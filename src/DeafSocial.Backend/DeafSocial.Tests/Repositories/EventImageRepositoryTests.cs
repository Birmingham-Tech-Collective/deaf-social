using AutoFixture;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using DeafSocial.Tests.Support;

namespace DeafSocial.Tests.Repositories;

[Collection(nameof(RepositoryTestCollection))]
public class EventImageRepositoryTests(TestFixture testFixture) : RepositoryTestBase(testFixture)
{
    private readonly IFixture _fixture = TestFixtureFactory.Create();

    [Fact]
    public async Task CreateImageAtomic_FirstImage_BecomesTheCover()
    {
        var eventId = await CreateTestEventId();
        using var scope = CreateScope();
        var imageRepo = scope.ServiceProvider.GetRequiredService<IEventImageRepository>();

        var image = await imageRepo.CreateImageAtomic(
            eventId, "key-1", "https://example.com/1.jpg", "photo.jpg", "image/jpeg", 1024);

        image.IsCover.ShouldBeTrue();
        image.SortOrder.ShouldBe(0);
    }

    [Fact]
    public async Task CreateImageAtomic_SubsequentImages_AreNotCoverAndHaveAscendingSortOrder()
    {
        var eventId = await CreateTestEventId();
        using var scope = CreateScope();
        var imageRepo = scope.ServiceProvider.GetRequiredService<IEventImageRepository>();

        await imageRepo.CreateImageAtomic(eventId, "key-1", "https://example.com/1.jpg", "1.jpg", "image/jpeg", 1024);
        var second = await imageRepo.CreateImageAtomic(eventId, "key-2", "https://example.com/2.jpg", "2.jpg", "image/jpeg", 1024);
        var third  = await imageRepo.CreateImageAtomic(eventId, "key-3", "https://example.com/3.jpg", "3.jpg", "image/jpeg", 1024);

        second.IsCover.ShouldBeFalse();
        second.SortOrder.ShouldBe(1);
        third.IsCover.ShouldBeFalse();
        third.SortOrder.ShouldBe(2);
    }

    [Fact]
    public async Task CreateImageAtomic_ConcurrentFirstImages_ExactlyOneBecomesTheCover()
    {
        var eventId = await CreateTestEventId();

        // Two separate scopes give two independent DbContext instances, matching how
        // two concurrent HTTP requests would be handled in production.
        using var scope1 = CreateScope();
        using var scope2 = CreateScope();
        var repo1 = scope1.ServiceProvider.GetRequiredService<IEventImageRepository>();
        var repo2 = scope2.ServiceProvider.GetRequiredService<IEventImageRepository>();

        var results = await Task.WhenAll(
            repo1.CreateImageAtomic(eventId, "key-1", "https://example.com/1.jpg", "1.jpg", "image/jpeg", 1024),
            repo2.CreateImageAtomic(eventId, "key-2", "https://example.com/2.jpg", "2.jpg", "image/jpeg", 1024)
        );

        results.Count(r => r.IsCover).ShouldBe(1);
        results.Count(r => !r.IsCover).ShouldBe(1);
    }

    private async Task<Guid> CreateTestEventId()
    {
        using var scope = CreateScope();
        var userRepo  = scope.ServiceProvider.GetRequiredService<IUserRepository>();
        var eventRepo = scope.ServiceProvider.GetRequiredService<IEventRepository>();

        var organiser = await userRepo.AddUser(
            name: _fixture.Create<string>(),
            email: $"{Guid.NewGuid():N}@example.com",
            sub: Guid.NewGuid(),
            displayName: _fixture.Create<string>());

        var evt = await eventRepo.CreateEvent(_fixture.CreateEventData(
            organiser.Id,
            startAtUtc: DateTimeOffset.UtcNow.AddDays(1),
            duration: TimeSpan.FromHours(1)));

        return evt.Id;
    }
}
