using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using MediatR;

namespace DeafSocial.Application.Events;

public static class SearchEvents
{
    public sealed record Command(
        SearchEventsRequest Request,
        CurrentUser CurrentUser) : IRequest<Result<Response>>;

    public sealed record SearchEventsRequest(
        double? Latitude,
        double? Longitude,
        double? RadiusKm,
        DateTimeOffset? StartAfter,
        DateTimeOffset? StartBefore,
        string[]? Tags,
        string? SearchText,
        bool OnlyMyEvents = false,
        int Page = 1,
        int PageSize = 20,
        bool SortDescending = false);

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
        LocationDto Location,
        string Timezone,
        string? CoverImageUrl,
        DateTimeOffset? LatestUpdateAtUtc);

    public sealed record LocationDto(
        LocationType LocationType,
        string LocationName,
        string? LocationDescription,
        string? PlaceId,
        string? OnlineUrl,
        string? Postcode,
        double? Latitude,
        double? Longitude);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventUpdateRepository updateRepository)
        : IRequestHandler<Command, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Command command, CancellationToken cancellationToken)
        {
            var request = command.Request;

            // Validate and normalize pagination parameters
            var page = request.Page < 1 ? 1 : request.Page;
            var pageSize = request.PageSize < 1 ? 20 : request.PageSize;
            if (pageSize > 100) pageSize = 100; // Cap at 100 items per page

            if (request.OnlyMyEvents && !command.CurrentUser.IsAuthenticated)
            {
                return Result.Unauthorized();
            }

            var result = await eventRepository.SearchEvents(new SearchEventsData(
                request.Latitude,
                request.Longitude,
                request.RadiusKm,
                request.StartAfter,
                request.StartBefore,
                request.Tags,
                request.SearchText,
                page,
                pageSize,
                ForUserId: request.OnlyMyEvents ? command.CurrentUser.UserId : null,
                SortDescending: request.SortDescending));

            var latestUpdates = await updateRepository.GetLatestUpdateTimes(
                result.Events.Select(e => e.Id).ToList());

            var eventDtos = result.Events.Select(e =>
            {
                var cover = e.Images.FirstOrDefault(i => i.IsCover) ?? e.Images.FirstOrDefault();
                return new EventDto(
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
                    new LocationDto(
                        e.Location.LocationType,
                        e.Location.LocationName,
                        e.Location.LocationDescription,
                        e.Location.PlaceId,
                        e.Location.OnlineUrl,
                        e.Location.Postcode,
                        e.Location.Coordinates?.Y,
                        e.Location.Coordinates?.X),
                    e.Timezone,
                    cover?.Url,
                    latestUpdates.TryGetValue(e.Id, out var latest) ? latest : null);
            });

            var totalPages = (int)Math.Ceiling(result.TotalCount / (double)pageSize);

            return Result.Success(new Response(
                eventDtos,
                page,
                pageSize,
                result.TotalCount,
                totalPages));
        }
    }
}
