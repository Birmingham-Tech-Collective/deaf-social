using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventUpdateRepository
{
    Task<IReadOnlyList<EventUpdate>> GetByEventId(Guid eventId);
    Task Add(EventUpdate update);

    /// <summary>Timestamp of the most recent update for an event, or null if it has none.</summary>
    Task<DateTimeOffset?> GetLatestUpdateTime(Guid eventId);

    /// <summary>Latest-update timestamps for many events in one query. Events with no updates are omitted.</summary>
    Task<IReadOnlyDictionary<Guid, DateTimeOffset>> GetLatestUpdateTimes(IReadOnlyCollection<Guid> eventIds);
}
