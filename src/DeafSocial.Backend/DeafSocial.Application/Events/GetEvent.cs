using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using MediatR;

namespace DeafSocial.Application.Events;

public static class GetEvent
{
    public sealed record Query(Guid EventId, CurrentUser CurrentUser) : IRequest<Result<Response>>;

    public sealed record Response(
        EventDto Event,
        bool IsOrganiser,
        bool IsGoing);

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
        IEnumerable<EventImageDto> Images,
        string? CoverImageUrl,
        string? VideoUrl,
        DateTimeOffset? LatestUpdateAtUtc);

    public sealed record EventImageDto(
        Guid Id,
        string Url,
        bool IsCover,
        int SortOrder);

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
        IEventBookingRepository bookingRepository,
        IEventUpdateRepository updateRepository) : IRequestHandler<Query, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Query query, CancellationToken cancellationToken)
        {
            var evt = await eventRepository.GetById(query.EventId);
            if (evt is null)
            {
                return Result.NotFound();
            }

            var isOrganiser = query.CurrentUser.IsAuthenticated && evt.OrganiserUserId == query.CurrentUser.UserId;
            var isGoing = false;

            if (query.CurrentUser.IsAuthenticated && !isOrganiser)
            {
                var booking = await bookingRepository.GetBooking(evt.Id, query.CurrentUser.UserId);
                if (booking is not null && booking.BookingConfirmed && !booking.Cancelled)
                {
                    isGoing = true;
                }
            }

            var imageDtos = evt.Images
                .Select(i => new EventImageDto(i.Id, i.Url, i.IsCover, i.SortOrder))
                .ToList();

            var latestUpdateAtUtc = await updateRepository.GetLatestUpdateTime(evt.Id);

            var dto = new EventDto(
                evt.Id,
                evt.OrganiserUserId,
                evt.Organiser.Name,
                evt.Title,
                evt.Description,
                evt.StartAtUtc,
                evt.Duration,
                evt.MaxCapacity,
                evt.Tags,
                evt.AccessibilityInformation,
                evt.GuestCount,
                new LocationDto(
                    evt.Location.LocationType,
                    evt.Location.LocationName,
                    evt.Location.LocationDescription,
                    evt.Location.PlaceId,
                    evt.Location.OnlineUrl,
                    evt.Location.Postcode,
                    evt.Location.Coordinates?.Y,
                    evt.Location.Coordinates?.X),
                evt.Timezone,
                imageDtos,
                imageDtos.FirstOrDefault(i => i.IsCover)?.Url ?? imageDtos.FirstOrDefault()?.Url,
                evt.VideoUrl,
                latestUpdateAtUtc);

            return Result.Success(new Response(dto, isOrganiser, isGoing));
        }
    }
}
