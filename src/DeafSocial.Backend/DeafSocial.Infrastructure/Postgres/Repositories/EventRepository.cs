using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class EventRepository : IEventRepository
{
    private readonly AppDbContext _dbContext;

    public EventRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Event?> GetById(Guid eventId)
    {
        return await _dbContext.Events
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(e => e.Id == eventId);
    }

    public async Task<Event> CreateEvent(CreateEventData data)
    {
        var evt = new Event
        {
            Id = Guid.NewGuid(),
            OrganiserUserId = data.OrganiserUserId,
            Title = data.Title,
            Description = data.Description,
            StartAtUtc = data.StartAtUtc,
            Duration = data.Duration,
            MaxCapacity = data.MaxCapacity,
            Tags = data.Tags,
            AccessibilityInformation = data.AccessibilityInformation,
            Location = data.Location,
            Timezone = data.Timezone,
            GuestCount = 0
        };

        var saved = await _dbContext.Events.AddAsync(evt);
        await _dbContext.SaveChangesAsync();

        // Load the organiser relationship
        await _dbContext.Entry(evt)
            .Reference(e => e.Organiser)
            .LoadAsync();

        return saved.Entity;
    }

    public async Task<SearchEventsResult> SearchEvents(SearchEventsData data)
    {
        var query = _dbContext.Events
            .Include(e => e.Organiser)
            .AsQueryable();

        // Location-based search using PostGIS
        if (data.Latitude.HasValue && data.Longitude.HasValue && data.RadiusKm.HasValue)
        {
            var point = new Point(data.Longitude.Value, data.Latitude.Value) { SRID = 4326 };
            var radiusMeters = data.RadiusKm.Value * 1000;
            
            query = query.Where(e => 
                e.Location.Coordinates != null &&
                e.Location.Coordinates.Distance(point) <= radiusMeters);
        }

        // Date range filtering
        if (data.StartAfter.HasValue)
        {
            query = query.Where(e => e.StartAtUtc >= data.StartAfter.Value);
        }

        if (data.StartBefore.HasValue)
        {
            query = query.Where(e => e.StartAtUtc <= data.StartBefore.Value);
        }

        // Tags filtering (PostgreSQL array contains)
        if (data.Tags != null && data.Tags.Length > 0)
        {
            query = query.Where(e => e.Tags != null && e.Tags.Any(t => data.Tags.Contains(t)));
        }

        // Text search on title and description
        if (!string.IsNullOrWhiteSpace(data.SearchText))
        {
            var searchLower = data.SearchText.ToLower();
            query = query.Where(e => 
                e.Title.ToLower().Contains(searchLower) ||
                (e.Description != null && e.Description.ToLower().Contains(searchLower)));
        }

        // Get total count before pagination
        var totalCount = await query.CountAsync();

        // Order by start time
        query = query.OrderBy(e => e.StartAtUtc);

        // Apply pagination
        var skip = (data.Page - 1) * data.PageSize;
        var events = await query
            .Skip(skip)
            .Take(data.PageSize)
            .ToListAsync();

        return new SearchEventsResult(events, totalCount);
    }
}
