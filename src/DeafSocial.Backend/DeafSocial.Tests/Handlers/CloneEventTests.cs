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

public class CloneEventTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly CloneEvent.Handler _sut;

    public CloneEventTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _sut = _fixture.Create<CloneEvent.Handler>();
    }

    [Fact]
    public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();

        var result = await _sut.Handle(
            new CloneEvent.Command(Guid.NewGuid(), BuildRequest(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenUserIsNotOrganiser_ReturnsForbidden()
    {
        var organiserUserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var sourceEvent = BuildEvent(organiserUserId);

        _eventRepository.Setup(repo => repo.GetById(sourceEvent.Id))
            .ReturnsAsync(sourceEvent);

        var result = await _sut.Handle(
            new CloneEvent.Command(sourceEvent.Id, BuildRequest(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Forbidden);
    }

    [Fact]
    public async Task Handle_WhenUserIsOrganiser_ClonesEvent()
    {
        var organiserUserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, organiserUserId)
            .Create();
        var sourceEvent = BuildEvent(organiserUserId);
        var clonedEvent = BuildEvent(organiserUserId);
        CloneEventData? captured = null;

        _eventRepository.Setup(repo => repo.GetById(sourceEvent.Id))
            .ReturnsAsync(sourceEvent);
        _eventRepository.Setup(repo => repo.CloneEvent(It.IsAny<CloneEventData>()))
            .Callback<CloneEventData>(data => captured = data)
            .ReturnsAsync(clonedEvent);

        var request = BuildRequest();
        var result = await _sut.Handle(
            new CloneEvent.Command(sourceEvent.Id, request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
        result.Value.ShouldBe(clonedEvent.Id);
        captured.ShouldNotBeNull();
        captured!.SourceEventId.ShouldBe(sourceEvent.Id);
        captured.OrganiserUserId.ShouldBe(organiserUserId);
        captured.StartAtUtc.ShouldBe(request.StartAtUtc);
    }

    private CloneEvent.CloneEventRequest BuildRequest()
        => new(
            DateTimeOffset.UtcNow.AddDays(7),
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            null);

    private Event BuildEvent(Guid organiserUserId)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.OrganiserUserId, organiserUserId)
            .With(e => e.Organiser, new User { Id = organiserUserId, Name = "Organiser" })
            .With(e => e.Location, new Domain.Entities.Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
