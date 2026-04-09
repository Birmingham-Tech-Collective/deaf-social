using AutoFixture;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using DeafSocial.Tests.Support;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventRepositoryTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task CreateEventPersists()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var createEventData = _fixture.CreateEventData(
            organiser.Id,
            title: "Test Event",
            description: "Desc",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(2),
            maxCapacity: 10,
            tags: ["social"],
            accessibilityInformation: "Accessible");

        var created = await eventRepository.CreateEvent(createEventData);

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
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var matching = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Chess Meetup",
            description: "Board games",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2),
            duration: TimeSpan.FromHours(1),
            tags: ["games", "social"],
            accessibilityInformation: "Accessible"));

        await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Cooking Class",
            description: "Food",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(3),
            duration: TimeSpan.FromHours(1),
            tags: ["cooking"],
            accessibilityInformation: "Accessible"));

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

    [Fact]
    public async Task CloneEventCreatesNewEventLinkedToSource()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var sourceEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Original Event",
            description: "Original description",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2),
            duration: TimeSpan.FromHours(2),
            maxCapacity: 20,
            tags: ["social"],
            accessibilityInformation: "Accessible"));

        var cloned = await eventRepository.CloneEvent(new CloneEventData(
            sourceEvent.Id,
            organiser.Id,
            DateTimeOffset.UtcNow.AddDays(9),
            Title: "Cloned Event"));

        cloned.ShouldNotBeNull();
        cloned!.Id.ShouldNotBe(sourceEvent.Id);
        cloned.SourceEventId.ShouldBe(sourceEvent.Id);
        cloned.Title.ShouldBe("Cloned Event");
        cloned.GuestCount.ShouldBe(0);

        var saved = await dbContext.Events
            .FirstOrDefaultAsync(x => x.Id == cloned.Id, TestContext.Current.CancellationToken);

        saved.ShouldNotBeNull();
        saved!.SourceEventId.ShouldBe(sourceEvent.Id);
    }

    [Fact]
    public async Task SearchEvents_WhenFilteredToOrganiser_ReturnsOnlyTheirEvents()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());
        var otherOrganiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var ownEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Own Event",
            description: "Mine",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(5),
            duration: TimeSpan.FromHours(1),
            accessibilityInformation: "Accessible"));

        await eventRepository.CreateEvent(_fixture.CreateEventData(
            otherOrganiser.Id,
            title: "Other Event",
            description: "Theirs",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(5),
            duration: TimeSpan.FromHours(1),
            accessibilityInformation: "Accessible"));

        var result = await eventRepository.SearchEvents(new SearchEventsData(
            null,
            null,
            null,
            null,
            null,
            null,
            null,
            1,
            10,
            organiser.Id));

        result.TotalCount.ShouldBe(1);
        result.Events.Select(e => e.Id).ShouldBe(new[] { ownEvent.Id });
    }
}
