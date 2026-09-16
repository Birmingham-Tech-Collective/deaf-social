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
    string Timezone,
    Guid? SourceEventId = null,
    string? VideoUrl = null);

public sealed record SearchEventsData(
    double? Latitude,
    double? Longitude,
    double? RadiusKm,
    DateTimeOffset? StartAfter,
    DateTimeOffset? StartBefore,
    string[]? Tags,
    string? SearchText,
    int Page,
    int PageSize,
    Guid? OrganiserUserId = null,
    Guid? ForUserId = null,
    bool SortDescending = false);

public sealed record CloneEventData(
    Guid SourceEventId,
    Guid OrganiserUserId,
    DateTimeOffset StartAtUtc,
    string? Title = null,
    string? Description = null,
    TimeSpan? Duration = null,
    int? MaxCapacity = null,
    string[]? Tags = null,
    string? AccessibilityInformation = null,
    Location? Location = null,
    string? Timezone = null);

public sealed record UpdateEventData(
    Guid EventId,
    string Title,
    string? Description,
    DateTimeOffset StartAtUtc,
    TimeSpan Duration,
    int? MaxCapacity,
    string[]? Tags,
    string AccessibilityInformation,
    Location Location,
    string Timezone,
    string? VideoUrl = null);

public interface IEventRepository
{
    Task<Event?> GetById(Guid eventId);

    Task<Event> CreateEvent(CreateEventData data);

    Task UpdateEvent(UpdateEventData data);

    Task<Event?> CloneEvent(CloneEventData data);

    Task<SearchEventsResult> SearchEvents(SearchEventsData data);

    Task IncrementGuestCount(Guid eventId);

    Task DecrementGuestCount(Guid eventId);
}
