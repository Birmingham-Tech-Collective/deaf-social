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

public class CancelBookingTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly Mock<IEventBookingRepository> _bookingRepository;
    private readonly CancelBooking.Handler _sut;

    public CancelBookingTests()
    {
        _fixture = new Fixture().Customize(new AutoMoqCustomization { ConfigureMembers = true });
        _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
            .ForEach(b => _fixture.Behaviors.Remove(b));
        _fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        _fixture.Customize<Coordinate>(_ => _.FromFactory(() => new Coordinate(0, 0)));
        _fixture.Customize<Point>(_ => _.FromFactory(() => new Point(0, 0) { SRID = 4326 }));
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _bookingRepository = _fixture.Freeze<Mock<IEventBookingRepository>>();
        _sut = _fixture.Create<CancelBooking.Handler>();
    }

    [Fact]
    public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();

        var result = await _sut.Handle(
            new CancelBooking.Command(Guid.NewGuid(), "reason", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenEventNotFound_ReturnsNotFound()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();

        _eventRepository.Setup(repo => repo.GetById(It.IsAny<Guid>()))
            .ReturnsAsync((Event?)null);

        var result = await _sut.Handle(
            new CancelBooking.Command(Guid.NewGuid(), "reason", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenBookingAlreadyCancelled_ReturnsSuccess()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var evt = BuildEvent(guestCount: 2);
        var booking = _fixture.Build<EventBooking>()
            .With(b => b.EventId, evt.Id)
            .With(b => b.UserId, currentUser.UserId)
            .With(b => b.Cancelled, true)
            .With(b => b.BookingConfirmed, false)
            .Create();

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);
        _bookingRepository.Setup(repo => repo.GetBooking(evt.Id, currentUser.UserId))
            .ReturnsAsync(booking);

        var result = await _sut.Handle(
            new CancelBooking.Command(evt.Id, "reason", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        evt.GuestCount.ShouldBe(2);
    }

    [Fact]
    public async Task Handle_WhenBookingActive_CancelsAndDecrementsGuestCount()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var evt = BuildEvent(guestCount: 1);
        var booking = _fixture.Build<EventBooking>()
            .With(b => b.EventId, evt.Id)
            .With(b => b.UserId, currentUser.UserId)
            .With(b => b.Cancelled, false)
            .With(b => b.BookingConfirmed, true)
            .Create();

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);
        _bookingRepository.Setup(repo => repo.GetBooking(evt.Id, currentUser.UserId))
            .ReturnsAsync(booking);

        var result = await _sut.Handle(
            new CancelBooking.Command(evt.Id, "reason", currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        booking.Cancelled.ShouldBeTrue();
        booking.BookingConfirmed.ShouldBeFalse();
        booking.CancellationReason.ShouldBe("reason");
        evt.GuestCount.ShouldBe(0);
    }

    private Event BuildEvent(int guestCount)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.GuestCount, guestCount)
            .With(e => e.Location, new Domain.Entities.Location())
            .With(e => e.Organiser, new User())
            .Create();
}
