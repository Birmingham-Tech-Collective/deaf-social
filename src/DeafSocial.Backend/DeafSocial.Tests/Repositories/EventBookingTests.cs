using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;
using Shouldly;
using Location = DeafSocial.Domain.Entities.Location;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventBookingTests(TestFixture testFixture) : IAsyncDisposable
{
    [Fact]
    public async Task BookEventCreatesBookingAndIncrementsGuestCount()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var organiser = await userRepository.AddUser(
            name: "Organiser",
            email: "organiser.booking@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "organiser");

        var attendee = await userRepository.AddUser(
            name: "Attendee",
            email: "attendee.booking@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "attendee");

        var evt = await eventRepository.CreateEvent(
            organiserUserId: organiser.Id,
            title: "Booking Event",
            description: "Test",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(1),
            maxCapacity: 5,
            tags: new[] { "test" },
            accessibilityInformation: "Accessible",
            location: new Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            timezone: "Europe/London");

        var handler = new BookEvent.Handler(eventRepository, bookingRepository);
        var currentUser = new CurrentUser
        {
            IsAuthenticated = true,
            UserId = attendee.Id,
            Name = attendee.Name,
            Email = attendee.Email
        };

        var result = await handler.Handle(
            new BookEvent.Command(evt.Id, currentUser),
            TestContext.Current.CancellationToken);

        result.IsSuccess.ShouldBeTrue();

        var booking = await dbContext.EventBookings
            .FirstOrDefaultAsync(
                b => b.EventId == evt.Id && b.UserId == attendee.Id,
                TestContext.Current.CancellationToken);

        booking.ShouldNotBeNull();
        booking!.Cancelled.ShouldBeFalse();
        booking.BookingConfirmed.ShouldBeTrue();

        var updatedEvent = await dbContext.Events
            .FirstAsync(e => e.Id == evt.Id, TestContext.Current.CancellationToken);

        updatedEvent.GuestCount.ShouldBe(1);
    }

    [Fact]
    public async Task CancelBookingMarksCancelledAndDecrementsGuestCount()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var organiser = await userRepository.AddUser(
            name: "Organiser",
            email: "organiser.cancel@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "organiser");

        var attendee = await userRepository.AddUser(
            name: "Attendee",
            email: "attendee.cancel@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "attendee");

        var evt = await eventRepository.CreateEvent(
            organiserUserId: organiser.Id,
            title: "Cancel Event",
            description: "Test",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2),
            duration: TimeSpan.FromHours(1),
            maxCapacity: 5,
            tags: new[] { "test" },
            accessibilityInformation: "Accessible",
            location: new Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            timezone: "Europe/London");

        var bookHandler = new BookEvent.Handler(eventRepository, bookingRepository);
        var currentUser = new CurrentUser
        {
            IsAuthenticated = true,
            UserId = attendee.Id,
            Name = attendee.Name,
            Email = attendee.Email
        };

        var bookResult = await bookHandler.Handle(
            new BookEvent.Command(evt.Id, currentUser),
            TestContext.Current.CancellationToken);

        bookResult.IsSuccess.ShouldBeTrue();

        var cancelHandler = new CancelBooking.Handler(eventRepository, bookingRepository);
        var cancelResult = await cancelHandler.Handle(
            new CancelBooking.Command(evt.Id, "Can't make it", currentUser),
            TestContext.Current.CancellationToken);

        cancelResult.IsSuccess.ShouldBeTrue();

        var booking = await dbContext.EventBookings
            .FirstOrDefaultAsync(
                b => b.EventId == evt.Id && b.UserId == attendee.Id,
                TestContext.Current.CancellationToken);

        booking.ShouldNotBeNull();
        booking!.Cancelled.ShouldBeTrue();
        booking.BookingConfirmed.ShouldBeFalse();
        booking.CancellationReason.ShouldBe("Can't make it");

        var updatedEvent = await dbContext.Events
            .FirstAsync(e => e.Id == evt.Id, TestContext.Current.CancellationToken);

        updatedEvent.GuestCount.ShouldBe(0);
    }

    public async ValueTask DisposeAsync()
    {
        using var scope = testFixture.CreateScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        await dbContext.EventBookings.ExecuteDeleteAsync();
        await dbContext.Events.ExecuteDeleteAsync();
        await dbContext.Users.ExecuteDeleteAsync();
    }
}
