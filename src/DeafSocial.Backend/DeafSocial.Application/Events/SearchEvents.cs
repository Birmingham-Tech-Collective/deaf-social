using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using MediatR;

namespace DeafSocial.Application.Events;

public static class SearchEvents
{
    public sealed record Command(SearchEventsRequest Request) : IRequest<Response>;

    public sealed record SearchEventsRequest(
        double? Latitude,
        double? Longitude,
        double? RadiusKm,
        DateTimeOffset? StartAfter,
        DateTimeOffset? StartBefore,
        string[]? Tags,
        string? SearchText,
        int Page = 1,
        int PageSize = 20);

    public sealed record Response(
        IEnumerable<EventDto> Events,
        int Page,
        int PageSize,
        int TotalCount,
        int TotalPages);

    public sealed record EventDto(
        Guid Id,
        Guid OrganiserUserId,
        string OrganiserName,
        string Title,
        string? Description,
        DateTimeOffset StartAtUtc,
        TimeSpan Duration,
        int? MaxCapacity,
        string[]? Tags,
        string AccessibilityInformation,
        int GuestCount,
        Location Location,
        string Timezone);

    public sealed class Handler : IRequestHandler<Command, Response>
    {
        private readonly IEventRepository _eventRepository;

        public Handler(IEventRepository eventRepository) => _eventRepository = eventRepository;

        public async Task<Response> Handle(Command command, CancellationToken cancellationToken)
        {
            var request = command.Request;
            
            // Validate and normalize pagination parameters
            var page = request.Page < 1 ? 1 : request.Page;
            var pageSize = request.PageSize < 1 ? 20 : request.PageSize;
            if (pageSize > 100) pageSize = 100; // Cap at 100 items per page

            var result = await _eventRepository.SearchEvents(
                request.Latitude,
                request.Longitude,
                request.RadiusKm,
                request.StartAfter,
                request.StartBefore,
                request.Tags,
                request.SearchText,
                page,
                pageSize);

            var eventDtos = result.Events.Select(e => new EventDto(
                e.Id,
                e.OrganiserUserId,
                e.Organiser.Name,
                e.Title,
                e.Description,
                e.StartAtUtc,
                e.Duration,
                e.MaxCapacity,
                e.Tags,
                e.AccessibilityInformation,
                e.GuestCount,
                e.Location,
                e.Timezone));

            var totalPages = (int)Math.Ceiling(result.TotalCount / (double)pageSize);

            return new Response(
                eventDtos,
                page,
                pageSize,
                result.TotalCount,
                totalPages);
        }
    }
}
