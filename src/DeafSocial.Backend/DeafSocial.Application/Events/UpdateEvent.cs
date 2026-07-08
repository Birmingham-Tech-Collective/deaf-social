using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Domain.Support;
using DeafSocial.Application.Messaging;
using Ardalis.Result;

namespace DeafSocial.Application.Events;

public static class UpdateEvent
{
    public sealed record Command(
        Guid EventId,
        UpdateEventRequest Request,
        CurrentUser CurrentUser) : IRequest<Result>;

    public sealed record UpdateEventRequest(
        string Title,
        string? Description,
        DateTimeOffset StartAtUtc,
        TimeSpan Duration,
        int? MaxCapacity,
        string[]? Tags,
        string AccessibilityInformation,
        LocationRequest Location,
        string? Timezone,
        string? VideoUrl = null);

    public sealed record LocationRequest(
        LocationType LocationType,
        string LocationName,
        string? LocationDescription,
        string? PlaceId,
        string? OnlineUrl,
        string? Postcode,
        double? Latitude,
        double? Longitude);

    public sealed class Handler : IRequestHandler<Command, Result>
    {
        private readonly IEventRepository _eventRepository;

        public Handler(IEventRepository eventRepository)
        {
            _eventRepository = eventRepository;
        }

        public async Task<Result> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
                return Result.Unauthorized();

            var evt = await _eventRepository.GetById(command.EventId);
            if (evt is null)
                return Result.NotFound();

            if (evt.OrganiserUserId != command.CurrentUser.UserId)
                return Result.Forbidden("Only the organiser can edit this event.");

            var request = command.Request;

            if (request.VideoUrl is not null && !CreateEvent.VideoUrlValidator.IsValid(request.VideoUrl))
            {
                return Result.Invalid(new ValidationError(
                    nameof(request.VideoUrl),
                    "Video URL must be a YouTube, Instagram or Facebook video link."));
            }

            var location = new Location
            {
                LocationType = request.Location.LocationType,
                LocationName = request.Location.LocationName,
                LocationDescription = request.Location.LocationDescription,
                PlaceId = request.Location.PlaceId,
                OnlineUrl = request.Location.OnlineUrl,
                Postcode = request.Location.Postcode,
                Coordinates = request.Location.Latitude.HasValue && request.Location.Longitude.HasValue
                    ? PointHelpers.CreatePoint(
                        request.Location.Longitude.Value,
                        request.Location.Latitude.Value)
                    : null
            };

            await _eventRepository.UpdateEvent(new UpdateEventData(
                command.EventId,
                request.Title,
                request.Description,
                request.StartAtUtc,
                request.Duration,
                request.MaxCapacity,
                request.Tags,
                request.AccessibilityInformation,
                location,
                request.Timezone ?? "Europe/London",
                request.VideoUrl));

            return Result.Success();
        }
    }
}
