using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Domain.Support;
using DeafSocial.Application.Messaging;

namespace DeafSocial.Application.Events;

public static class CloneEvent
{
    public sealed record Command(
        Guid EventId,
        CloneEventRequest Request,
        CurrentUser CurrentUser) : IRequest<Result<Guid>>;

    public sealed record CloneEventRequest(
        DateTimeOffset StartAtUtc,
        string? Title,
        string? Description,
        TimeSpan? Duration,
        int? MaxCapacity,
        string[]? Tags,
        string? AccessibilityInformation,
        CreateEvent.LocationRequest? Location,
        string? Timezone);

    public sealed class Handler(IEventRepository eventRepository) : IRequestHandler<Command, Result<Guid>>
    {
        public async Task<Result<Guid>> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
            {
                return Result.Unauthorized();
            }

            var source = await eventRepository.GetById(command.EventId);
            if (source is null)
            {
                return Result.NotFound();
            }

            if (source.OrganiserUserId != command.CurrentUser.UserId)
            {
                return Result.Forbidden();
            }

            var request = command.Request;
            var clonedEvent = await eventRepository.CloneEvent(new CloneEventData(
                command.EventId,
                command.CurrentUser.UserId,
                request.StartAtUtc,
                request.Title,
                request.Description,
                request.Duration,
                request.MaxCapacity,
                request.Tags,
                request.AccessibilityInformation,
                MapLocation(request.Location),
                request.Timezone));

            return clonedEvent is null
                ? Result.NotFound()
                : Result.Created(clonedEvent.Id);
        }

        private static Location? MapLocation(CreateEvent.LocationRequest? request)
        {
            if (request is null)
            {
                return null;
            }

            return new Location
            {
                LocationType = request.LocationType,
                LocationName = request.LocationName,
                LocationDescription = request.LocationDescription,
                PlaceId = request.PlaceId,
                OnlineUrl = request.OnlineUrl,
                Postcode = request.Postcode,
                Coordinates = request.Latitude.HasValue && request.Longitude.HasValue
                    ? PointHelpers.CreatePoint(
                        request.Longitude.Value,
                        request.Latitude.Value)
                    : null
            };
        }
    }
}
