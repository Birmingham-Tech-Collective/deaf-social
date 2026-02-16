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

public class GetEventTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly Mock<IEventBookingRepository> _bookingRepository;
    private readonly GetEvent.Handler _sut;

    public GetEventTests()
    {
        _fixture = new Fixture().Customize(new AutoMoqCustomization { ConfigureMembers = true });
        _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
            .ForEach(b => _fixture.Behaviors.Remove(b));
        _fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        _fixture.Customize<Coordinate>(_ => _.FromFactory(() => new Coordinate(0, 0)));
        _fixture.Customize<Point>(_ => _.FromFactory(() => new Point(0, 0) { SRID = 4326 }));
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _bookingRepository = _fixture.Freeze<Mock<IEventBookingRepository>>();
        _sut = _fixture.Create<GetEvent.Handler>();
    }

    [Fact]
    public async Task Handle_WhenEventNotFound_ReturnsNotFound()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();

        _eventRepository.Setup(repo => repo.GetById(It.IsAny<Guid>()))
            .ReturnsAsync((Event?)null);

        var result = await _sut.Handle(
            new GetEvent.Query(Guid.NewGuid(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenUserIsOrganiser_ReturnsIsOrganiserTrue()
    {
        var userId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, userId)
            .Create();
        var evt = BuildEvent(organiserUserId: userId);

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);

        var result = await _sut.Handle(
            new GetEvent.Query(evt.Id, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.IsOrganiser.ShouldBeTrue();
        result.Value.IsGoing.ShouldBeFalse();
    }

    [Fact]
    public async Task Handle_WhenUserHasBooking_ReturnsIsGoingTrue()
    {
        var organiserId = Guid.NewGuid();
        var userId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, userId)
            .Create();
        var evt = BuildEvent(organiserUserId: organiserId);
        var booking = _fixture.Build<EventBooking>()
            .With(b => b.EventId, evt.Id)
            .With(b => b.UserId, userId)
            .With(b => b.BookingConfirmed, true)
            .With(b => b.Cancelled, false)
            .Create();

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);
        _bookingRepository.Setup(repo => repo.GetBooking(evt.Id, userId))
            .ReturnsAsync(booking);

        var result = await _sut.Handle(
            new GetEvent.Query(evt.Id, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.IsOrganiser.ShouldBeFalse();
        result.Value.IsGoing.ShouldBeTrue();
    }

    private Event BuildEvent(Guid organiserUserId)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.OrganiserUserId, organiserUserId)
            .With(e => e.Organiser, new User { Id = organiserUserId, Name = "Organiser" })
            .With(e => e.Location, new Domain.Entities.Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
