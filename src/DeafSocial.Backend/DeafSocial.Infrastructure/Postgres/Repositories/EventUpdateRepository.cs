using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal sealed class EventUpdateRepository : IEventUpdateRepository
{
    private readonly AppDbContext _dbContext;

    public EventUpdateRepository(AppDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    public async Task<IReadOnlyList<EventUpdate>> GetByEventId(Guid eventId)
    {
        return await _dbContext.EventUpdates
            .Where(u => u.EventId == eventId)
            .OrderByDescending(u => u.CreatedAtUtc)
            .ToListAsync();
    }

    public async Task Add(EventUpdate update)
    {
        await _dbContext.EventUpdates.AddAsync(update);
        await _dbContext.SaveChangesAsync();
    }

    public async Task<DateTimeOffset?> GetLatestUpdateTime(Guid eventId)
    {
        return await _dbContext.EventUpdates
            .Where(u => u.EventId == eventId)
            .OrderByDescending(u => u.CreatedAtUtc)
            .Select(u => (DateTimeOffset?)u.CreatedAtUtc)
            .FirstOrDefaultAsync();
    }

    public async Task<IReadOnlyDictionary<Guid, DateTimeOffset>> GetLatestUpdateTimes(IReadOnlyCollection<Guid> eventIds)
    {
        if (eventIds.Count == 0)
        {
            return new Dictionary<Guid, DateTimeOffset>();
        }

        return await _dbContext.EventUpdates
            .Where(u => eventIds.Contains(u.EventId))
            .GroupBy(u => u.EventId)
            .Select(g => new { EventId = g.Key, Latest = g.Max(u => u.CreatedAtUtc) })
            .ToDictionaryAsync(x => x.EventId, x => x.Latest);
    }
}
