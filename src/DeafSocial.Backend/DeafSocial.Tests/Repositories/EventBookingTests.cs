using AutoFixture;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using DeafSocial.Tests.Support;
using Location = DeafSocial.Domain.Entities.Location;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventBookingTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task AddBookingPersists()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        (User attendee, Event evt) = await SetupData(userRepository, eventRepository);

        var bookingToAdd = CreateBooking(evt.Id, attendee.Id);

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
        
        var bookingToAdd = CreateBooking(evt.Id, attendee.Id);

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
        var fixture = TestFixtureFactory.Create();
        var organiser = await userRepository.AddUser(
            name: fixture.Create<string>()[..5],
            email: $"767676@example.com",
            sub: Guid.NewGuid(),
            displayName: fixture.Create<string>()[..5]);

        var attendee = await userRepository.AddUser(
            name: fixture.Create<string>()[..5],
            email: $"676767@example.com",
            sub: Guid.NewGuid(),
            displayName: fixture.Create<string>()[..5]);

        var evt = await eventRepository.CreateEvent(fixture.CreateEventData(
            organiser.Id,
            title: "Booking Event",
            description: "Test",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(1),
            maxCapacity: 5,
            tags: ["test"],
            accessibilityInformation: "Accessible",
            location: fixture.Build<Location>()
                .With(x => x.LocationName, "Test Venue")
                .With(x=>x.Postcode, "b33 2kl")
                .Create()));
        return (attendee, evt);
    }

    private EventBooking CreateBooking(Guid eventId, Guid userId)
    {
        return _fixture.Build<EventBooking>()
            .Without(x => x.Event)
            .Without(x => x.User)
            .With(x => x.EventId, eventId)
            .With(x => x.UserId, userId)
            .With(x => x.BookedAt, DateTimeOffset.UtcNow)
            .With(x => x.BookingConfirmed, true)
            .With(x => x.Cancelled, false)
            .With(x => x.CancellationReason, (string?)null)
            .Create();
    }

}
