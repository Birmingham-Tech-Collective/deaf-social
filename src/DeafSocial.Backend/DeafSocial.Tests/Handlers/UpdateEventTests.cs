using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Tests.Support;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class UpdateEventTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly UpdateEvent.Handler _sut;

    public UpdateEventTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _sut = _fixture.Create<UpdateEvent.Handler>();
    }

    [Fact]
    public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, false)
            .Create();

        var result = await _sut.Handle(
            new UpdateEvent.Command(Guid.NewGuid(), BuildRequest(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenEventNotFound_ReturnsNotFound()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .Create();

        _eventRepository.Setup(r => r.GetById(It.IsAny<Guid>()))
            .ReturnsAsync((Event?)null);

        var result = await _sut.Handle(
            new UpdateEvent.Command(Guid.NewGuid(), BuildRequest(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenUserIsNotOrganiser_ReturnsForbidden()
    {
        var organiserUserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, Guid.NewGuid())
            .Create();
        var evt = BuildEvent(organiserUserId);

        _eventRepository.Setup(r => r.GetById(evt.Id))
            .ReturnsAsync(evt);

        var result = await _sut.Handle(
            new UpdateEvent.Command(evt.Id, BuildRequest(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Forbidden);
    }

    [Fact]
    public async Task Handle_WithInvalidVideoUrl_ReturnsInvalid()
    {
        var organiserUserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, organiserUserId)
            .Create();
        var evt = BuildEvent(organiserUserId);

        _eventRepository.Setup(r => r.GetById(evt.Id))
            .ReturnsAsync(evt);

        var request = BuildRequest() with { VideoUrl = "https://notavideo.example.com/watch?v=abc" };

        var result = await _sut.Handle(
            new UpdateEvent.Command(evt.Id, request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Invalid);
    }

    [Fact]
    public async Task Handle_WhenUserIsOrganiser_UpdatesEvent()
    {
        var organiserUserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(u => u.IsAuthenticated, true)
            .With(u => u.UserId, organiserUserId)
            .Create();
        var evt = BuildEvent(organiserUserId);
        UpdateEventData? captured = null;

        _eventRepository.Setup(r => r.GetById(evt.Id))
            .ReturnsAsync(evt);
        _eventRepository.Setup(r => r.UpdateEvent(It.IsAny<UpdateEventData>()))
            .Callback<UpdateEventData>(d => captured = d)
            .Returns(Task.CompletedTask);

        var request = BuildRequest();
        var result = await _sut.Handle(
            new UpdateEvent.Command(evt.Id, request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        captured.ShouldNotBeNull();
        captured!.EventId.ShouldBe(evt.Id);
        captured.Title.ShouldBe(request.Title);
    }

    private static UpdateEvent.UpdateEventRequest BuildRequest()
        => new(
            Title: "Updated Title",
            Description: "Updated description",
            StartAtUtc: DateTimeOffset.UtcNow.AddDays(3),
            Duration: TimeSpan.FromHours(2),
            MaxCapacity: 50,
            Tags: ["social"],
            AccessibilityInformation: "BSL available",
            Location: new UpdateEvent.LocationRequest(
                LocationType: LocationType.InPerson,
                LocationName: "Test Venue",
                LocationDescription: null,
                PlaceId: null,
                OnlineUrl: null,
                Postcode: "SW1A 1AA",
                Latitude: 51.501,
                Longitude: -0.141),
            Timezone: "Europe/London",
            VideoUrl: null);

    private Event BuildEvent(Guid organiserUserId)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.OrganiserUserId, organiserUserId)
            .With(e => e.Location, new Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
