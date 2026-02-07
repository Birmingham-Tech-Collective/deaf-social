using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;
using Shouldly;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventRepositoryTests(TestFixture testFixture) : IAsyncDisposable
{
    [Fact]
    public async Task CreateEventPersists()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var organiser = await userRepository.AddUser(
            name: "Organiser",
            email: "organiser@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "organiser");

        var location = new Domain.Entities.Location
        {
            LocationType = LocationType.InPerson,
            LocationName = "Test Venue",
            Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
        };

        var created = await eventRepository.CreateEvent(
            organiserUserId: organiser.Id,
            title: "Test Event",
            description: "Desc",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(2),
            maxCapacity: 10,
            tags: new[] { "social" },
            accessibilityInformation: "Accessible",
            location: location,
            timezone: "Europe/London");

        var saved = await dbContext.Events
            .Include(e => e.Organiser)
            .FirstOrDefaultAsync(x => x.Id == created.Id, TestContext.Current.CancellationToken);

        saved.ShouldNotBeNull();
        saved!.Title.ShouldBe("Test Event");
        saved.Organiser.Id.ShouldBe(organiser.Id);
    }

    [Fact]
    public async Task SearchEventsReturnsMatchingResults()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: "Organiser",
            email: "organiser2@gmail.com",
            sub: Guid.NewGuid(),
            displayName: "organiser");

        var matching = await eventRepository.CreateEvent(
            organiserUserId: organiser.Id,
            title: "Chess Meetup",
            description: "Board games",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2),
            duration: TimeSpan.FromHours(1),
            maxCapacity: null,
            tags: new[] { "games", "social" },
            accessibilityInformation: "Accessible",
            location: new Domain.Entities.Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            timezone: "Europe/London");

        await eventRepository.CreateEvent(
            organiserUserId: organiser.Id,
            title: "Cooking Class",
            description: "Food",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(3),
            duration: TimeSpan.FromHours(1),
            maxCapacity: null,
            tags: new[] { "cooking" },
            accessibilityInformation: "Accessible",
            location: new Domain.Entities.Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            timezone: "Europe/London");

        var result = await eventRepository.SearchEvents(
            latitude: 51.5072,
            longitude: -0.1276,
            radiusKm: 10,
            startAfter: DateTimeOffset.UtcNow.AddDays(1),
            startBefore: DateTimeOffset.UtcNow.AddDays(4),
            tags: new[] { "games" },
            searchText: "chess",
            page: 1,
            pageSize: 10);

        result.TotalCount.ShouldBe(1);
        result.Events.ShouldContain(e => e.Id == matching.Id);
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
