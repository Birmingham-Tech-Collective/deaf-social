using Ardalis.Specification.EntityFrameworkCore;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using NetTopologySuite.Geometries;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class EventRepository : RepositoryBase<Event>, IEventRepository
{
    private readonly AppDbContext _dbContext;

    public EventRepository(AppDbContext dbContext) : base(dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<Event?> GetById(Guid eventId)
    {
        return await _dbContext.Events
            .FirstOrDefaultAsync(e => e.Id == eventId);
    }

    public async Task<Event> CreateEvent(
        Guid organiserUserId,
        string title,
        string? description,
        DateTimeOffset startAtUtc,
        TimeSpan duration,
        int? maxCapacity,
        string[]? tags,
        string accessibilityInformation,
        Domain.Entities.Location location,
        string timezone)
    {
        var evt = new Event
        {
            Id = Guid.NewGuid(),
            OrganiserUserId = organiserUserId,
            Title = title,
            Description = description,
            StartAtUtc = startAtUtc,
            Duration = duration,
            MaxCapacity = maxCapacity,
            Tags = tags,
            AccessibilityInformation = accessibilityInformation,
            Location = location,
            Timezone = timezone,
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

    public async Task<SearchEventsResult> SearchEvents(
        double? latitude,
        double? longitude,
        double? radiusKm,
        DateTimeOffset? startAfter,
        DateTimeOffset? startBefore,
        string[]? tags,
        string? searchText,
        int page,
        int pageSize)
    {
        var query = _dbContext.Events
            .Include(e => e.Organiser)
            .AsQueryable();

        // Location-based search using PostGIS
        if (latitude.HasValue && longitude.HasValue && radiusKm.HasValue)
        {
            var point = new Point(longitude.Value, latitude.Value) { SRID = 4326 };
            var radiusMeters = radiusKm.Value * 1000;
            
            query = query.Where(e => 
                e.Location.Coordinates != null &&
                e.Location.Coordinates.Distance(point) <= radiusMeters);
        }

        // Date range filtering
        if (startAfter.HasValue)
        {
            query = query.Where(e => e.StartAtUtc >= startAfter.Value);
        }

        if (startBefore.HasValue)
        {
            query = query.Where(e => e.StartAtUtc <= startBefore.Value);
        }

        // Tags filtering (PostgreSQL array contains)
        if (tags != null && tags.Length > 0)
        {
            query = query.Where(e => e.Tags != null && e.Tags.Any(t => tags.Contains(t)));
        }

        // Text search on title and description
        if (!string.IsNullOrWhiteSpace(searchText))
        {
            var searchLower = searchText.ToLower();
            query = query.Where(e => 
                e.Title.ToLower().Contains(searchLower) ||
                (e.Description != null && e.Description.ToLower().Contains(searchLower)));
        }

        // Get total count before pagination
        var totalCount = await query.CountAsync();

        // Order by start time
        query = query.OrderBy(e => e.StartAtUtc);

        // Apply pagination
        var skip = (page - 1) * pageSize;
        var events = await query
            .Skip(skip)
            .Take(pageSize)
            .ToListAsync();

        return new SearchEventsResult(events, totalCount);
    }
}
