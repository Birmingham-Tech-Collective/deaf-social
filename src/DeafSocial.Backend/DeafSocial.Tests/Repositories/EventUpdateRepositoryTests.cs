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
public class EventUpdateRepositoryTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task Add_PersistsUpdate()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var updateRepository = scope.ServiceProvider.GetRequiredService<IEventUpdateRepository>();
        var dbContext = scope.ServiceProvider.GetRequiredService<AppDbContext>();

        var (_, evt) = await SetupData(userRepository, eventRepository);

        var update = new EventUpdate
        {
            Id = Guid.NewGuid(),
            EventId = evt.Id,
            Message = "Venue has changed to the main hall.",
            CreatedAtUtc = DateTimeOffset.UtcNow
        };

        await updateRepository.Add(update);

        var saved = await dbContext.EventUpdates
            .FirstOrDefaultAsync(u => u.Id == update.Id, TestContext.Current.CancellationToken);

        saved.ShouldNotBeNull();
        saved!.Message.ShouldBe("Venue has changed to the main hall.");
        saved.EventId.ShouldBe(evt.Id);
    }

    [Fact]
    public async Task GetByEventId_ReturnsUpdatesNewestFirst()
    {
        using var scope = testFixture.CreateScope();
        var userRepository = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepository = scope.ServiceProvider.GetRequiredService<IEventRepository>();
        var updateRepository = scope.ServiceProvider.GetRequiredService<IEventUpdateRepository>();

        var (_, evt) = await SetupData(userRepository, eventRepository);

        var older = new EventUpdate
        {
            Id = Guid.NewGuid(),
            EventId = evt.Id,
            Message = "First update",
            CreatedAtUtc = DateTimeOffset.UtcNow.AddHours(-2)
        };
        var newer = new EventUpdate
        {
            Id = Guid.NewGuid(),
            EventId = evt.Id,
            Message = "Second update",
            CreatedAtUtc = DateTimeOffset.UtcNow.AddHours(-1)
        };

        await updateRepository.Add(older);
        await updateRepository.Add(newer);

        var updates = await updateRepository.GetByEventId(evt.Id);

        updates.Count.ShouldBe(2);
        updates[0].Message.ShouldBe("Second update");
        updates[1].Message.ShouldBe("First update");
    }

    [Fact]
    public async Task GetByEventId_ReturnsEmptyForUnknownEvent()
    {
        using var scope = testFixture.CreateScope();
        var updateRepository = scope.ServiceProvider.GetRequiredService<IEventUpdateRepository>();

        var updates = await updateRepository.GetByEventId(Guid.NewGuid());

        updates.ShouldBeEmpty();
    }

    private async Task<(User organiser, Event evt)> SetupData(IUserRepository userRepository, IEventRepository eventRepository)
    {
        var organiser = await userRepository.AddUser(
            name: _fixture.Create<string>()[..5],
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>()[..5]);

        var evt = await eventRepository.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            title: "Update Test Event",
            description: "Test",
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(1),
            location: _fixture.Build<Location>()
                .With(x => x.LocationName, "Test Venue")
                .With(x => x.Postcode, "SW1A 1AA")
                .Create()));

        return (organiser, evt);
    }
}
