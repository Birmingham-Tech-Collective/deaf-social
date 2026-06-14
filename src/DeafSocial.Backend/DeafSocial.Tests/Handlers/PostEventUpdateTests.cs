using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Tests.Support;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class PostEventUpdateTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly Mock<IEventUpdateRepository> _updateRepository;
    private readonly Mock<IFeatureFlagService> _featureFlagService;
    private readonly PostEventUpdate.Handler _sut;

    public PostEventUpdateTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _updateRepository = _fixture.Freeze<Mock<IEventUpdateRepository>>();
        _featureFlagService = _fixture.Freeze<Mock<IFeatureFlagService>>();
        // CanSendUpdates enabled by default; individual tests can override
        _featureFlagService
            .Setup(f => f.IsEnabledAsync(FeatureFlags.CanSendUpdates, It.IsAny<Guid>()))
            .ReturnsAsync(true);
        _sut = _fixture.Create<PostEventUpdate.Handler>();
    }

    [Fact]
    public async Task Handle_WhenNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = new CurrentUser { IsAuthenticated = false };

        var result = await _sut.Handle(
            new PostEventUpdate.Command(Guid.NewGuid(), "Test message", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenCanSendUpdatesFlagDisabled_ReturnsForbidden()
    {
        _featureFlagService
            .Setup(f => f.IsEnabledAsync(FeatureFlags.CanSendUpdates, It.IsAny<Guid>()))
            .ReturnsAsync(false);
        var currentUser = AuthenticatedUser();

        var result = await _sut.Handle(
            new PostEventUpdate.Command(Guid.NewGuid(), "Test message", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Forbidden);
        _updateRepository.Verify(r => r.Add(It.IsAny<EventUpdate>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenEventNotFound_ReturnsNotFound()
    {
        var currentUser = AuthenticatedUser();
        _eventRepository.Setup(r => r.GetById(It.IsAny<Guid>())).ReturnsAsync((Event?)null);

        var result = await _sut.Handle(
            new PostEventUpdate.Command(Guid.NewGuid(), "Test message", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenNotOrganiser_ReturnsForbidden()
    {
        var currentUser = AuthenticatedUser();
        var evt = BuildEvent(Guid.NewGuid()); // different organiser

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);

        var result = await _sut.Handle(
            new PostEventUpdate.Command(evt.Id, "Test message", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Forbidden);
        _updateRepository.Verify(r => r.Add(It.IsAny<EventUpdate>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenMessageEmpty_ReturnsInvalid()
    {
        var currentUser = AuthenticatedUser();
        var evt = BuildEvent(currentUser.UserId);

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);

        var result = await _sut.Handle(
            new PostEventUpdate.Command(evt.Id, "   ", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Invalid);
    }

    [Fact]
    public async Task Handle_WhenMessageTooLong_ReturnsInvalid()
    {
        var currentUser = AuthenticatedUser();
        var evt = BuildEvent(currentUser.UserId);

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);

        var result = await _sut.Handle(
            new PostEventUpdate.Command(evt.Id, new string('x', 4001), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Invalid);
    }

    [Fact]
    public async Task Handle_WhenOrganiser_PersistsUpdate()
    {
        var currentUser = AuthenticatedUser();
        var evt = BuildEvent(currentUser.UserId);

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);

        EventUpdate? saved = null;
        _updateRepository.Setup(r => r.Add(It.IsAny<EventUpdate>()))
            .Callback<EventUpdate>(u => saved = u)
            .Returns(Task.CompletedTask);

        var result = await _sut.Handle(
            new PostEventUpdate.Command(evt.Id, "Event moved to new venue", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Created);
        _updateRepository.Verify(r => r.Add(It.IsAny<EventUpdate>()), Times.Once);
        saved.ShouldNotBeNull();
        saved!.EventId.ShouldBe(evt.Id);
        saved.Message.ShouldBe("Event moved to new venue");
    }

    private CurrentUser AuthenticatedUser()
        => new() { IsAuthenticated = true, UserId = Guid.NewGuid() };

    private Event BuildEvent(Guid organiserUserId)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.OrganiserUserId, organiserUserId)
            .With(e => e.Title, "Test Event")
            .With(e => e.Location, new Domain.Entities.Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
