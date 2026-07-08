using System.Text.RegularExpressions;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Application.Messaging;
using NetTopologySuite.Geometries;
using Ardalis.Result;
using DeafSocial.Domain.Support;

namespace DeafSocial.Application.Events;

public static class CreateEvent
{
    public sealed record Command(
        CreateEventRequest Request,
        CurrentUser CurrentUser) : IRequest<Result<Guid>>;

    public sealed record CreateEventRequest(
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

    public sealed class Handler : IRequestHandler<Command, Result<Guid>>
    {
        private readonly IEventRepository _eventRepository;
        private readonly IFeatureFlagService _featureFlagService;

        public Handler(IEventRepository eventRepository, IFeatureFlagService featureFlagService)
        {
            _eventRepository = eventRepository;
            _featureFlagService = featureFlagService;
        }

        public async Task<Result<Guid>> Handle(Command command, CancellationToken cancellationToken)
        {
            var isCreateEventEnabled = await _featureFlagService.IsEnabledAsync(FeatureFlags.CreateEvent, command.CurrentUser.UserId);
            if (!isCreateEventEnabled)
            {
                return Result.Forbidden("Event creation is not available");
            }

            var request = command.Request;

            if (request.VideoUrl is not null && !VideoUrlValidator.IsValid(request.VideoUrl))
            {
                return Result.Invalid(new ValidationError(
                    nameof(request.VideoUrl),
                    "Video URL must be a YouTube, Instagram or Facebook video link."));
            }

            var location = new Domain.Entities.Location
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

            var evt = await _eventRepository.CreateEvent(
                new CreateEventData(
                    command.CurrentUser.UserId,
                    request.Title,
                    request.Description,
                    request.StartAtUtc,
                    request.Duration,
                    request.MaxCapacity,
                    request.Tags,
                    request.AccessibilityInformation,
                    location,
                    request.Timezone ?? "Europe/London",
                    VideoUrl: request.VideoUrl));

            return Result.Created(evt.Id);
        }
    }

    internal static class VideoUrlValidator
    {
        private static readonly Regex YoutubeWatch = new(
            @"^https?://(www\.)?youtube\.com/watch\?.*v=[\w-]+", RegexOptions.IgnoreCase);
        private static readonly Regex YoutubeShort = new(
            @"^https?://youtu\.be/[\w-]+", RegexOptions.IgnoreCase);
        private static readonly Regex Instagram = new(
            @"^https?://(www\.)?instagram\.com/(p|reel)/[\w-]+", RegexOptions.IgnoreCase);
        private static readonly Regex FacebookWatch = new(
            @"^https?://(www\.)?facebook\.com/.*(\?v=\d+|/videos/\d+)", RegexOptions.IgnoreCase);
        private static readonly Regex FacebookShort = new(
            @"^https?://fb\.watch/[\w-]+", RegexOptions.IgnoreCase);

        public static bool IsValid(string url) =>
            YoutubeWatch.IsMatch(url) ||
            YoutubeShort.IsMatch(url) ||
            Instagram.IsMatch(url) ||
            FacebookWatch.IsMatch(url) ||
            FacebookShort.IsMatch(url);
    }
}
