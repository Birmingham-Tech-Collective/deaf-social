using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;
using Shouldly;
using Location = DeafSocial.Domain.Entities.Location;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventBookingTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    [Fact]
    public async Task AddBookingPersists()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        (User attendee, Event evt) = await SetupData(userRepository, eventRepository);

        var bookingToAdd = new EventBooking
        {
            EventId = evt.Id,
            UserId = attendee.Id,
            BookingConfirmed = true,
            BookedAt = DateTimeOffset.UtcNow,
            Cancelled = false,
            CancellationReason = null
        };

        await bookingRepository.AddBooking(bookingToAdd);

        var booking = await dbContext.EventBookings
            .FirstOrDefaultAsync(
                b => b.EventId == evt.Id && b.UserId == attendee.Id,
                TestContext.Current.CancellationToken);

        booking.ShouldNotBeNull();
        booking!.Cancelled.ShouldBeFalse();
        booking.BookingConfirmed.ShouldBeTrue();
    }

    
    [Fact]
    public async Task UpdateBookingMarksCancelled()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        (User attendee, Event evt) = await SetupData(userRepository, eventRepository);
        
        var bookingToAdd = new EventBooking
        {
            EventId = evt.Id,
            UserId = attendee.Id,
            BookingConfirmed = true,
            BookedAt = DateTimeOffset.UtcNow,
            Cancelled = false,
            CancellationReason = null
        };

        await bookingRepository.AddBooking(bookingToAdd);

        bookingToAdd.Cancelled = true;
        bookingToAdd.BookingConfirmed = false;
        bookingToAdd.CancellationReason = "Can't make it";

        await bookingRepository.UpdateBooking(bookingToAdd);

        var booking = await dbContext.EventBookings
            .FirstOrDefaultAsync(
                b => b.EventId == evt.Id && b.UserId == attendee.Id,
                TestContext.Current.CancellationToken);

        booking.ShouldNotBeNull();
        booking!.Cancelled.ShouldBeTrue();
        booking.BookingConfirmed.ShouldBeFalse();
        booking.CancellationReason.ShouldBe("Can't make it");
    }


    private static async Task<(User attendee, Event evt)> SetupData(IUserRepository userRepository, IEventRepository eventRepository)
    {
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
        return (attendee, evt);
    }

}
