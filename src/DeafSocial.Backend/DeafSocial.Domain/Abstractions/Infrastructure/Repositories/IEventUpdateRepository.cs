using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventUpdateRepository
{
    Task<IReadOnlyList<EventUpdate>> GetByEventId(Guid eventId);
    Task Add(EventUpdate update);
}
