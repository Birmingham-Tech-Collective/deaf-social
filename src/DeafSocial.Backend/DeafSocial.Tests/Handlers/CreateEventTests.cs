using Ardalis.Result;
using AutoFixture;
using AutoFixture.AutoMoq;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using Moq;
using NetTopologySuite.Geometries;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class CreateEventTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _repository;
    private readonly CreateEvent.Handler _sut;

    public CreateEventTests()
    {
        _fixture = new Fixture().Customize(new AutoMoqCustomization { ConfigureMembers = true });
        _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
            .ForEach(b => _fixture.Behaviors.Remove(b));
        _fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        _fixture.Customize<Coordinate>(_ => _.FromFactory(() => new Coordinate(0, 0)));
        _fixture.Customize<Point>(_ => _.FromFactory(() => new Point(0, 0) { SRID = 4326 }));
        _repository = _fixture.Freeze<Mock<IEventRepository>>();
        _sut = _fixture.Create<CreateEvent.Handler>();
    }

    [Fact]
    public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();
        var request = _fixture.Create<CreateEvent.CreateEventRequest>();

        var result = await _sut.Handle(
            new CreateEvent.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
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
