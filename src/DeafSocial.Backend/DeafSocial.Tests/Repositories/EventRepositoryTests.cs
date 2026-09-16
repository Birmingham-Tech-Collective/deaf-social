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

    [Fact]
    public async Task SearchEvents_WhenFilteredByForUserId_IncludesOrganisedAndBookedEvents()
    {
        // ForUserId matches: OrganiserUserId == userId OR a non-cancelled booking exists.
        // This test covers both branches in a single query to mirror real "my events" usage.
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();

        var me = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());
        var otherOrganiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        // Event A: I am the organiser
        var organisedEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            me.Id,
            title: "My Organised Event",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(3)));

        // Event B: Someone else organised it, but I have an active booking
        var bookedEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            otherOrganiser.Id,
            title: "Event I RSVPd To",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(4)));
        await bookingRepository.AddBooking(_fixture.CreateBooking(bookedEvent.Id, me.Id, cancelled: false));

        // Event C: I am not involved — should not appear
        await eventRepository.CreateEvent(_fixture.CreateEventData(
            otherOrganiser.Id,
            title: "Unrelated Event",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(5)));

        var result = await eventRepository.SearchEvents(new SearchEventsData(
            null, null, null, null, null, null, null,
            1, 10,
            ForUserId: me.Id));

        result.TotalCount.ShouldBe(2);
        result.Events.Select(e => e.Id).ShouldContain(organisedEvent.Id);
        result.Events.Select(e => e.Id).ShouldContain(bookedEvent.Id);
    }

    [Fact]
    public async Task SearchEvents_WhenFilteredByForUserId_ExcludesEventWhereCancelledBookingExists()
    {
        // A cancelled booking does not qualify as "my event" — the user opted out.
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var bookingRepository = scope.ServiceProvider.GetRequiredService<IEventBookingRepository>();

        var me = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());
        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var evt = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Event With Cancelled Booking",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2)));

        // Booking exists but is cancelled — must not surface under ForUserId
        await bookingRepository.AddBooking(_fixture.CreateBooking(evt.Id, me.Id, cancelled: true));

        var result = await eventRepository.SearchEvents(new SearchEventsData(
            null, null, null, null, null, null, null,
            1, 10,
            ForUserId: me.Id));

        result.TotalCount.ShouldBe(0);
    }

    [Fact]
    public async Task DecrementGuestCount_PersistsTheDecrementToTheDatabase()
    {
        // Regression: CancelBooking used to mutate GuestCount on the entity returned by
        // GetById, which runs under NoTracking — the decrement was never saved. This
        // proves DecrementGuestCount (an ExecuteUpdateAsync, like IncrementGuestCount)
        // actually persists.
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var evt = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Guest Count Event"));

        await eventRepository.IncrementGuestCount(evt.Id);
        await eventRepository.IncrementGuestCount(evt.Id);

        await eventRepository.DecrementGuestCount(evt.Id);

        var reloaded = await eventRepository.GetById(evt.Id);
        reloaded.ShouldNotBeNull();
        reloaded!.GuestCount.ShouldBe(1);
    }

    [Fact]
    public async Task DecrementGuestCount_WhenAlreadyZero_DoesNotGoNegative()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var evt = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Zero Guest Count Event"));

        await eventRepository.DecrementGuestCount(evt.Id);

        var reloaded = await eventRepository.GetById(evt.Id);
        reloaded.ShouldNotBeNull();
        reloaded!.GuestCount.ShouldBe(0);
    }

    [Fact]
    public async Task SearchEvents_WhenEventIsOngoing_IsIncludedInResults()
    {
        // StartAfter="now" should include an event that started before now but hasn't ended yet,
        // and exclude one whose start + duration is already in the past.
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var ongoingEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Ongoing Event",
            startAtUtc: DateTimeOffset.UtcNow.AddMinutes(-30),
            duration: TimeSpan.FromHours(2)));

        var endedEvent = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Ended Event",
            startAtUtc: DateTimeOffset.UtcNow.AddHours(-3),
            duration: TimeSpan.FromHours(1)));

        var result = await eventRepository.SearchEvents(new SearchEventsData(
            null, null, null,
            DateTimeOffset.UtcNow,
            null, null, null,
            1, 10));

        result.Events.Select(e => e.Id).ShouldContain(ongoingEvent.Id);
        result.Events.Select(e => e.Id).ShouldNotContain(endedEvent.Id);
    }

    [Fact]
    public async Task SearchEvents_WhenSortDescendingTrue_ReturnsMostRecentEventFirst()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        // Create in reverse order to ensure the result order is driven by the DB sort, not insertion order
        var later = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Later Event",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(10)));
        var earlier = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Earlier Event",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(2)));

        var ascending = await eventRepository.SearchEvents(new SearchEventsData(
            null, null, null, null, null, null, null,
            1, 10,
            SortDescending: false));

        var descending = await eventRepository.SearchEvents(new SearchEventsData(
            null, null, null, null, null, null, null,
            1, 10,
            SortDescending: true));

        var ascIds = ascending.Events.Select(e => e.Id).ToList();
        ascIds.IndexOf(earlier.Id).ShouldBeLessThan(ascIds.IndexOf(later.Id));

        var descIds = descending.Events.Select(e => e.Id).ToList();
        descIds.IndexOf(later.Id).ShouldBeLessThan(descIds.IndexOf(earlier.Id));
    }
}
