using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public sealed record SearchEventsResult(
    IEnumerable<Event> Events,
    int TotalCount);

public interface IEventRepository
{
    Task<Event?> GetById(Guid eventId);

    Task<Event> CreateEvent(
        Guid organiserUserId,
        string title,
        string? description,
        DateTimeOffset startAtUtc,
        TimeSpan duration,
        int? maxCapacity,
        string[]? tags,
        string accessibilityInformation,
        Location location,
        string timezone);

    Task<SearchEventsResult> SearchEvents(
        double? latitude,
        double? longitude,
        double? radiusKm,
        DateTimeOffset? startAfter,
        DateTimeOffset? startBefore,
        string[]? tags,
        string? searchText,
        int page,
        int pageSize);
}
