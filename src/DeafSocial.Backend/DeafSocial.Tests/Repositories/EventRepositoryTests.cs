using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using NetTopologySuite.Geometries;
using Shouldly;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventRepositoryTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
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

        var created = await eventRepository.CreateEvent(new CreateEventData(
            organiser.Id,
            "Test Event",
            "Desc",
            DateTimeOffset.UtcNow.AddDays(1),
            TimeSpan.FromHours(2),
            10,
            new[] { "social" },
            "Accessible",
            location,
            "Europe/London"));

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

        var matching = await eventRepository.CreateEvent(new CreateEventData(
            organiser.Id,
            "Chess Meetup",
            "Board games",
            DateTimeOffset.UtcNow.AddDays(2),
            TimeSpan.FromHours(1),
            null,
            new[] { "games", "social" },
            "Accessible",
            new Domain.Entities.Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            "Europe/London"));

        await eventRepository.CreateEvent(new CreateEventData(
            organiser.Id,
            "Cooking Class",
            "Food",
            DateTimeOffset.UtcNow.AddDays(3),
            TimeSpan.FromHours(1),
            null,
            new[] { "cooking" },
            "Accessible",
            new Domain.Entities.Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            },
            "Europe/London"));

        var result = await eventRepository.SearchEvents(new SearchEventsData(
            51.5072,
            -0.1276,
            10,
            DateTimeOffset.UtcNow.AddDays(1),
            DateTimeOffset.UtcNow.AddDays(4),
            new[] { "games" },
            "chess",
            1,
            10));

        result.TotalCount.ShouldBe(1);
        result.Events.ShouldContain(e => e.Id == matching.Id);
    }

}
