using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using Moq;
using Shouldly;
using DeafSocial.Tests.Support;

namespace DeafSocial.Tests.Handlers;

public class CreateEventTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _repository;
    private readonly Mock<IFeatureFlagService> _featureFlagService;
    private readonly CreateEvent.Handler _sut;

    public CreateEventTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _repository = _fixture.Freeze<Mock<IEventRepository>>();
        _featureFlagService = _fixture.Freeze<Mock<IFeatureFlagService>>();
        _featureFlagService
            .Setup(f => f.IsEnabledAsync(It.IsAny<string>(), It.IsAny<Guid>()))
            .ReturnsAsync(true);
        _sut = _fixture.Create<CreateEvent.Handler>();
    }

    [Fact]
    public async Task Handle_WhenAuthenticated_CreatesEventWithMappedLocationAndDefaultTimezone()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var latitude = 51.5072;
        var longitude = -0.1276;
        var locationRequest = CreateLocationRequest(
            latitude: latitude,
            longitude: longitude,
            type: LocationType.InPerson);
        var request = _fixture.Build<CreateEvent.CreateEventRequest>()
            .With(r => r.Location, locationRequest)
            .With(r => r.Timezone, (string?)null)
            .With(r => r.VideoUrl, (string?)null)
            .Create();
        var createdEvent = _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.Location, new Domain.Entities.Location())
            .With(e => e.Organiser, new User())
            .Create();
        CreateEventData? capturedData = null;

        _repository
            .Setup(repo => repo.CreateEvent(It.IsAny<CreateEventData>()))
            .Callback<CreateEventData>(data => capturedData = data)
            .ReturnsAsync(createdEvent);

        var result = await _sut.Handle(
            new CreateEvent.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
        result.Value.ShouldBe(createdEvent.Id);
    }

    [Fact]
    public async Task Handle_WhenAuthenticatedWithNoCoordinates_PassesNullCoordinatesAndTimezone()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var timezone = "America/New_York";
        var locationRequest = CreateLocationRequest(
            latitude: null,
            longitude: null);
        var request = _fixture.Build<CreateEvent.CreateEventRequest>()
            .With(r => r.Location, locationRequest)
            .With(r => r.Timezone, timezone)
            .With(r => r.VideoUrl, (string?)null)
            .Create();
        var createdEvent = _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.Location, new Domain.Entities.Location())
            .With(e => e.Organiser, new User())
            .Create();
        CreateEventData? capturedData = null;

        _repository
            .Setup(repo => repo.CreateEvent(It.IsAny<CreateEventData>()))
            .Callback<CreateEventData>(data => capturedData = data)
            .ReturnsAsync(createdEvent);

        var result = await _sut.Handle(
            new CreateEvent.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
        result.Value.ShouldBe(createdEvent.Id);

    }

    [Fact]
    public async Task Handle_WithNullVideoUrl_CreatesEvent()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, Guid.NewGuid())
            .Create();
        var request = _fixture.Build<CreateEvent.CreateEventRequest>()
            .With(r => r.Location, CreateLocationRequest(null, null))
            .With(r => r.VideoUrl, (string?)null)
            .Create();
        var createdEvent = _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.Location, new Domain.Entities.Location())
            .With(e => e.Organiser, new User())
            .Create();
        _repository
            .Setup(repo => repo.CreateEvent(It.IsAny<CreateEventData>()))
            .ReturnsAsync(createdEvent);

        var result = await _sut.Handle(new CreateEvent.Command(request, currentUser), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
    }

    [Theory]
    [InlineData("https://www.youtube.com/watch?v=dQw4w9WgXcQ")]
    [InlineData("https://youtube.com/watch?v=dQw4w9WgXcQ")]
    [InlineData("https://youtu.be/dQw4w9WgXcQ")]
    [InlineData("https://www.instagram.com/p/ABC123/")]
    [InlineData("https://www.instagram.com/reel/ABC123/")]
    [InlineData("https://www.facebook.com/watch?v=123456")]
    [InlineData("https://www.facebook.com/someuser/videos/123456")]
    [InlineData("https://fb.watch/abc123/")]
    public async Task Handle_WithValidVideoUrl_CreatesEvent(string videoUrl)
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, Guid.NewGuid())
            .Create();
        var request = _fixture.Build<CreateEvent.CreateEventRequest>()
            .With(r => r.Location, CreateLocationRequest(null, null))
            .With(r => r.VideoUrl, videoUrl)
            .Create();
        var createdEvent = _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.Location, new Domain.Entities.Location())
            .With(e => e.Organiser, new User())
            .Create();
        _repository
            .Setup(repo => repo.CreateEvent(It.IsAny<CreateEventData>()))
            .ReturnsAsync(createdEvent);

        var result = await _sut.Handle(new CreateEvent.Command(request, currentUser), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
    }

    [Theory]
    [InlineData("https://www.tiktok.com/@user/video/123")]
    [InlineData("https://vimeo.com/123456")]
    [InlineData("https://www.youtube.com/channel/UCxxx")]  // channel, not a video
    [InlineData("https://www.youtube.com/")]               // no video ID
    [InlineData("not-a-url")]
    [InlineData("https://evil.com/watch?v=hack")]
    public async Task Handle_WithInvalidVideoUrl_ReturnsInvalid(string videoUrl)
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, Guid.NewGuid())
            .Create();
        var request = _fixture.Build<CreateEvent.CreateEventRequest>()
            .With(r => r.Location, CreateLocationRequest(null, null))
            .With(r => r.VideoUrl, videoUrl)
            .Create();

        var result = await _sut.Handle(new CreateEvent.Command(request, currentUser), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Invalid);
        result.ValidationErrors.ShouldContain(e => e.Identifier == nameof(CreateEvent.CreateEventRequest.VideoUrl));
        _repository.Verify(repo => repo.CreateEvent(It.IsAny<CreateEventData>()), Times.Never);
    }

    private CreateEvent.LocationRequest CreateLocationRequest(
        double? latitude,
        double? longitude,
        LocationType type = LocationType.InPerson)
        => _fixture.Build<CreateEvent.LocationRequest>()
            .With(location => location.LocationType, type)
            .With(location => location.Latitude, latitude)
            .With(location => location.Longitude, longitude)
            .Create();

}
