using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public sealed record SearchEventsResult(
    IEnumerable<Event> Events,
    int TotalCount);

public sealed record CreateEventData(
    Guid OrganiserUserId,
    string Title,
    string? Description,
    DateTimeOffset StartAtUtc,
    TimeSpan Duration,
    int? MaxCapacity,
    string[]? Tags,
    string AccessibilityInformation,
    Location Location,
    string Timezone);

public sealed record SearchEventsData(
    double? Latitude,
    double? Longitude,
    double? RadiusKm,
    DateTimeOffset? StartAfter,
    DateTimeOffset? StartBefore,
    string[]? Tags,
    string? SearchText,
    int Page,
    int PageSize);

public interface IEventRepository
{
    Task<Event?> GetById(Guid eventId);

    Task<Event> CreateEvent(CreateEventData data);

    Task<SearchEventsResult> SearchEvents(SearchEventsData data);
}
