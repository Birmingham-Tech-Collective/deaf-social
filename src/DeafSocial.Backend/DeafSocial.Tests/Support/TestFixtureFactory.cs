using AutoFixture;
using AutoFixture.AutoMoq;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using NetTopologySuite.Geometries;

namespace DeafSocial.Tests.Support;

public static class TestFixtureFactory
{
    public static IFixture Create() => new Fixture().Customize(new BackendTestCustomization());

    public static IFixture CreateAutoMoq() => new Fixture()
        .Customize(new AutoMoqCustomization { ConfigureMembers = true })
        .Customize(new BackendTestCustomization());
}

public sealed class BackendTestCustomization : ICustomization
{
    public void Customize(IFixture fixture)
    {
        foreach (var behavior in fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList())
        {
            fixture.Behaviors.Remove(behavior);
        }

        fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        fixture.Customize<Coordinate>(_ => _
            .FromFactory(() => new Coordinate(-0.1276, 51.5072))
            .OmitAutoProperties());
        fixture.Customize<Point>(_ => _
            .FromFactory(() => new Point(-0.1276, 51.5072) { SRID = 4326 })
            .OmitAutoProperties());
        fixture.Customize<Domain.Entities.Location>(_ => _
            .FromFactory(() => new Domain.Entities.Location
            {
                LocationType = LocationType.InPerson,
                LocationName = "Test Venue",
                LocationDescription = "Test location",
                PlaceId = $"place-{Guid.NewGuid():N}",
                Postcode = "SW1A 1AA",
                Coordinates = new Point(-0.1276, 51.5072) { SRID = 4326 }
            })
            .OmitAutoProperties());
    }
}

public static class TestDataFactory
{
    public static CreateEventData CreateEventData(
        this IFixture fixture,
        Guid organiserUserId,
        string? title = null,
        string? description = null,
        DateTimeOffset? startAtUtc = null,
        TimeSpan? duration = null,
        int? maxCapacity = null,
        string[]? tags = null,
        string? accessibilityInformation = null,
        Domain.Entities.Location? location = null,
        string? timezone = null,
        Guid? sourceEventId = null)
    {
        return new CreateEventData(
            organiserUserId,
            title ?? fixture.Create<string>(),
            description ?? fixture.Create<string>(),
            startAtUtc ?? DateTimeOffset.UtcNow.AddDays(1),
            duration ?? TimeSpan.FromHours(1),
            maxCapacity,
            tags,
            accessibilityInformation ?? fixture.Create<string>(),
            location ?? fixture.Create<Domain.Entities.Location>(),
            timezone ?? "Europe/London",
            sourceEventId);
    }

    public static EventBooking CreateBooking(
        this IFixture fixture,
        Guid eventId,
        Guid userId,
        bool bookingConfirmed = true,
        bool cancelled = false,
        string? cancellationReason = null)
    {
        return fixture.Build<EventBooking>()
            .Without(x => x.Event)
            .Without(x => x.User)
            .With(x => x.EventId, eventId)
            .With(x => x.UserId, userId)
            .With(x => x.BookingConfirmed, bookingConfirmed)
            .With(x => x.Cancelled, cancelled)
            .With(x => x.CancellationReason, cancellationReason)
            .With(x => x.BookedAt, DateTimeOffset.UtcNow)
            .Create();
    }

    public static User CreatePersistedUser(this IFixture fixture)
    {
        return fixture.Build<User>()
            .With(x => x.Email, $"{Guid.NewGuid():N}@example.com")
            .Create();
    }
}
