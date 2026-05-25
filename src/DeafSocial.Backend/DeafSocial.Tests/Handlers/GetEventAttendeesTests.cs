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

public class GetEventAttendeesTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly Mock<IEventBookingRepository> _bookingRepository;
    private readonly Mock<IGuestBookingRepository> _guestBookingRepository;
    private readonly GetEventAttendees.Handler _sut;

    public GetEventAttendeesTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _bookingRepository = _fixture.Freeze<Mock<IEventBookingRepository>>();
        _guestBookingRepository = _fixture.Freeze<Mock<IGuestBookingRepository>>();
        _guestBookingRepository.Setup(r => r.GetGuestBookings(It.IsAny<Guid>()))
            .ReturnsAsync(Array.Empty<GuestBooking>());
        _sut = _fixture.Create<GetEventAttendees.Handler>();
    }

    [Fact]
    public async Task Handle_WhenUserNotAuthenticated_ReturnsUnauthorized()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();

        var result = await _sut.Handle(
            new GetEventAttendees.Query(Guid.NewGuid(), currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenUserNotOrganiser_ReturnsForbidden()
    {
        var organiserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var evt = BuildEvent(organiserId);

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);

        var result = await _sut.Handle(
            new GetEventAttendees.Query(evt.Id, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Forbidden);
    }

    [Fact]
    public async Task Handle_WhenOrganiser_ReturnsAttendees()
    {
        var organiserId = Guid.NewGuid();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, organiserId)
            .Create();
        var evt = BuildEvent(organiserId);
        var attendees = new List<User>
        {
            new() { Id = Guid.NewGuid(), Name = "Ada" },
            new() { Id = Guid.NewGuid(), Name = "Linus" }
        };

        _eventRepository.Setup(repo => repo.GetById(evt.Id))
            .ReturnsAsync(evt);
        _bookingRepository.Setup(repo => repo.GetAttendees(evt.Id))
            .ReturnsAsync(attendees);

        var result = await _sut.Handle(
            new GetEventAttendees.Query(evt.Id, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.Attendees.Count.ShouldBe(2);
        result.Value.Attendees[0].Id.ShouldBe(attendees[0].Id);
        result.Value.Attendees[1].Id.ShouldBe(attendees[1].Id);
    }

    private Event BuildEvent(Guid organiserUserId)
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.OrganiserUserId, organiserUserId)
            .With(e => e.Organiser, new User { Id = organiserUserId, Name = "Organiser" })
            .With(e => e.Location, new Domain.Entities.Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
