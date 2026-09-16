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
            .Include(e => e.Images.OrderBy(i => i.SortOrder))
            .FirstOrDefaultAsync(e => e.Id == eventId);
    }

    public async Task<Event> CreateEvent(CreateEventData data)
    {
        var evt = new Event
        {
            Id = Guid.NewGuid(),
            SourceEventId = data.SourceEventId,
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
            VideoUrl = data.VideoUrl,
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

    public async Task<Event?> CloneEvent(CloneEventData data)
    {
        var source = await _dbContext.Events
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(e => e.Id == data.SourceEventId);
        if (source is null)
        {
            return null;
        }

        var evt = new Event
        {
            Id = Guid.NewGuid(),
            SourceEventId = source.Id,
            OrganiserUserId = data.OrganiserUserId,
            Title = data.Title ?? source.Title,
            Description = data.Description ?? source.Description,
            StartAtUtc = data.StartAtUtc,
            Duration = data.Duration ?? source.Duration,
            MaxCapacity = data.MaxCapacity ?? source.MaxCapacity,
            Tags = data.Tags ?? source.Tags,
            AccessibilityInformation = data.AccessibilityInformation ?? source.AccessibilityInformation,
            GuestCount = 0,
            Timezone = data.Timezone ?? source.Timezone,
            Location = CloneLocation(data.Location ?? source.Location),
            VideoUrl = source.VideoUrl
        };

        var saved = await _dbContext.Events.AddAsync(evt);
        await _dbContext.SaveChangesAsync();

        await _dbContext.Entry(evt)
            .Reference(e => e.Organiser)
            .LoadAsync();

        return saved.Entity;
    }

    public async Task UpdateEvent(UpdateEventData data)
    {
        var evt = await _dbContext.Events
            .AsTracking()
            .FirstOrDefaultAsync(e => e.Id == data.EventId);
        if (evt is null) return;

        evt.Title = data.Title;
        evt.Description = data.Description;
        evt.StartAtUtc = data.StartAtUtc;
        evt.Duration = data.Duration;
        evt.MaxCapacity = data.MaxCapacity;
        evt.Tags = data.Tags;
        evt.AccessibilityInformation = data.AccessibilityInformation;
        evt.Timezone = data.Timezone;
        evt.VideoUrl = data.VideoUrl;

        // Location is an EF Core owned type — mutate properties in-place so the
        // change tracker detects them; replacing the reference is not tracked.
        evt.Location.LocationType = data.Location.LocationType;
        evt.Location.LocationName = data.Location.LocationName;
        evt.Location.LocationDescription = data.Location.LocationDescription;
        evt.Location.PlaceId = data.Location.PlaceId;
        evt.Location.OnlineUrl = data.Location.OnlineUrl;
        evt.Location.Postcode = data.Location.Postcode;
        evt.Location.Coordinates = data.Location.Coordinates;

        await _dbContext.SaveChangesAsync();
    }

    public async Task<SearchEventsResult> SearchEvents(SearchEventsData data)
    {
        var query = _dbContext.Events
            .Include(e => e.Organiser)
            .Include(e => e.Images.OrderBy(i => i.SortOrder))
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

        // Date range filtering — includes events that have started but not yet ended
        if (data.StartAfter.HasValue)
        {
            query = query.Where(e => e.StartAtUtc + e.Duration >= data.StartAfter.Value);
        }

        if (data.StartBefore.HasValue)
        {
            query = query.Where(e => e.StartAtUtc <= data.StartBefore.Value);
        }

        if (data.OrganiserUserId.HasValue)
        {
            query = query.Where(e => e.OrganiserUserId == data.OrganiserUserId.Value);
        }

        if (data.ForUserId.HasValue)
        {
            var userId = data.ForUserId.Value;
            query = query.Where(e =>
                e.OrganiserUserId == userId ||
                e.Bookings.Any(b => b.UserId == userId && !b.Cancelled));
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
        query = data.SortDescending
            ? query.OrderByDescending(e => e.StartAtUtc)
            : query.OrderBy(e => e.StartAtUtc);

        // Apply pagination
        var skip = (data.Page - 1) * data.PageSize;
        var events = await query
            .Skip(skip)
            .Take(data.PageSize)
            .ToListAsync();

        return new SearchEventsResult(events, totalCount);
    }

    public async Task IncrementGuestCount(Guid eventId)
    {
        await _dbContext.Events
            .Where(e => e.Id == eventId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.GuestCount, e => e.GuestCount + 1));
    }

    public async Task DecrementGuestCount(Guid eventId)
    {
        await _dbContext.Events
            .Where(e => e.Id == eventId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.GuestCount, e => e.GuestCount > 0 ? e.GuestCount - 1 : 0));
    }

    private static Domain.Entities.Location CloneLocation(Domain.Entities.Location source)
    {
        return new Domain.Entities.Location
        {
            LocationType = source.LocationType,
            LocationName = source.LocationName,
            LocationDescription = source.LocationDescription,
            PlaceId = source.PlaceId,
            OnlineUrl = source.OnlineUrl,
            Postcode = source.Postcode,
            Coordinates = source.Coordinates is null
                ? null
                : (Point)source.Coordinates.Copy()
        };
    }
}
