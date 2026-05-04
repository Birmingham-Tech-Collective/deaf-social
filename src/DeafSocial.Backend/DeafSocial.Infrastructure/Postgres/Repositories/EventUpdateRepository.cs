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
}
