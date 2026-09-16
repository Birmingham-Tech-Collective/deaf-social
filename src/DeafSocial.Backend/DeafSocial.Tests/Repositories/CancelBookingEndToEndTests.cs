using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Tests.Support;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;

namespace DeafSocial.Tests.Repositories;

// End-to-end regression test for the "11 going, 9 attendees listed" production bug.
// Exercises the real CancelBooking.Handler against real repositories backed by the
// Postgres testcontainer (no mocks), simulating exactly what happened: 11 RSVPs, then
// 2 cancellations. Each step opens its own scope/DbContext, matching how a real HTTP
// request is scoped in production — that matters here, because the original bug was an
// artifact of EF Core's NoTracking policy, which a shared in-process DbContext would mask.
[Collection(nameof(RepositoryTestCollection))]
public class CancelBookingEndToEndTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task CancelBooking_EndToEnd_KeepsGuestCountInSyncWithTheAttendeeList()
    {
        Guid eventId;
        var attendeeIds = new List<Guid>();

        using (var scope = testFixture.CreateScope())
        {
            var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
            var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

            var organiser = await userRepository.AddUser(
                name: _fixture.Create<string>(),
                email: $"{Guid.NewGuid():N}@example.com",
                sub: Guid.NewGuid(),
                displayName: _fixture.Create<string>());

            var evt = await eventRepository.CreateEvent(_fixture.CreateEventData(
                organiser.Id,
                title: "Guest Count Sync Event"));
            eventId = evt.Id;
        }

        // 11 people RSVP — matches the reported "11 going". Each booking is its own
        // scope, same as each RSVP being a separate HTTP request in production.
        for (var i = 0; i < 11; i++)
        {
            using var scope = testFixture.CreateScope();
            var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
            var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
            var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();

            var attendee = await userRepository.AddUser(
                name: _fixture.Create<string>(),
                email: $"{Guid.NewGuid():N}@example.com",
                sub: Guid.NewGuid(),
                displayName: _fixture.Create<string>());
            attendeeIds.Add(attendee.Id);

            await bookingRepository.AddBooking(new EventBooking
            {
                EventId = eventId,
                UserId = attendee.Id,
                BookingConfirmed = true,
                BookedAt = DateTimeOffset.UtcNow,
                Cancelled = false
            });
            await eventRepository.IncrementGuestCount(eventId);
        }

        using (var scope = testFixture.CreateScope())
        {
            var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
            var afterBooking = await eventRepository.GetById(eventId);
            afterBooking!.GuestCount.ShouldBe(11);
        }

        // 2 of them cancel — this runs the exact CancelBooking.Handler that runs in
        // production, wired to the REAL repositories (no mocks), each in its own
        // fresh scope exactly like a real cancel-RSVP HTTP request.
        foreach (var cancellingUserId in attendeeIds.Take(2))
        {
            using var scope = testFixture.CreateScope();
            var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
            var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
            var handler = new CancelBooking.Handler(eventRepository, bookingRepository);

            var currentUser = new CurrentUser { IsAuthenticated = true, UserId = cancellingUserId };
            var result = await handler.Handle(
                new CancelBooking.Command(eventId, "Can't make it", currentUser),
                CancellationToken.None);

            result.IsSuccess.ShouldBeTrue();
        }

        using (var scope = testFixture.CreateScope())
        {
            var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
            var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();

            // Attendee list: live query, always correct — 9 remain.
            var remainingAttendees = await bookingRepository.GetAttendees(eventId);
            remainingAttendees.Count.ShouldBe(9);

            // Guest count: reloaded from a FRESH scope/DbContext, exactly like GetEvent
            // does for the "X people going" figure shown on the event page.
            var reloaded = await eventRepository.GetById(eventId);
            reloaded!.GuestCount.ShouldBe(9, "GuestCount should track the 2 cancellations and match the attendee list");
        }
    }
}
