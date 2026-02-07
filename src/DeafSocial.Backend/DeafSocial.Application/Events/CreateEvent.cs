using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using MediatR;
using NetTopologySuite.Geometries;

namespace DeafSocial.Application.Events;

public static class CreateEvent
{
    public sealed record Command(
        CreateEventRequest Request,
        CurrentUser CurrentUser) : IRequest<Response>;

    public sealed record Response(Guid Id);

    public sealed record CreateEventRequest(
        string Title,
        string? Description,
        DateTimeOffset StartAtUtc,
        TimeSpan Duration,
        int? MaxCapacity,
        string[]? Tags,
        string AccessibilityInformation,
        LocationRequest Location,
        string? Timezone);

    public sealed record LocationRequest(
        LocationType LocationType,
        string LocationName,
        string? LocationDescription,
        string? OnlineUrl,
        string? Postcode,
        double? Latitude,
        double? Longitude);

    public sealed class Handler : IRequestHandler<Command, Response>
    {
        private readonly IEventRepository _eventRepository;

        public Handler(IEventRepository eventRepository) => _eventRepository = eventRepository;

        public async Task<Response> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
            {
                throw new UnauthorizedAccessException("User must be authenticated to create events");
            }

            var request = command.Request;
            var location = new Domain.Entities.Location
            {
                LocationType = request.Location.LocationType,
                LocationName = request.Location.LocationName,
                LocationDescription = request.Location.LocationDescription,
                OnlineUrl = request.Location.OnlineUrl,
                Postcode = request.Location.Postcode,
                Coordinates = request.Location.Latitude.HasValue && request.Location.Longitude.HasValue
                    ? new Point(
                        request.Location.Longitude.Value,
                        request.Location.Latitude.Value)
                    { SRID = 4326 }
                    : null
            };

            var evt = await _eventRepository.CreateEvent(
                command.CurrentUser.UserId,
                request.Title,
                request.Description,
                request.StartAtUtc,
                request.Duration,
                request.MaxCapacity,
                request.Tags,
                request.AccessibilityInformation,
                location,
                request.Timezone ?? "Europe/London");

            return new Response(evt.Id);
        }
    }
}
