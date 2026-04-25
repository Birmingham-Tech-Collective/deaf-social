using DeafSocial.Infrastructure.Caching;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using Shouldly;
using Xunit;

namespace DeafSocial.Tests.Caching;

public class MemoryCacheServiceTests
{
    [Fact]
    public async Task GetOrCreateAsync_WithValidValue_ReturnsFactoryResult()
    {
        // Arrange
        var cache = new MemoryCache(Options.Create(new MemoryCacheOptions()));
        var options = Options.Create(new CachingOptions());
        var cacheService = new MemoryCacheService(cache, options);
        var expectedValue = "test-value";

        // Act
        var result = await cacheService.GetOrCreateAsync(
            "key",
            (ct) => new ValueTask<string>(expectedValue));

        // Assert
        result.ShouldBe(expectedValue);
    }

    [Fact]
    public async Task GetOrCreateAsync_WithValidValue_CachesResult()
    {
        // Arrange
        var cache = new MemoryCache(Options.Create(new MemoryCacheOptions()));
        var options = Options.Create(new CachingOptions());
        var cacheService = new MemoryCacheService(cache, options);
        var callCount = 0;

        // Act - call twice, second should use cache
        var result1 = await cacheService.GetOrCreateAsync(
            "key",
            (ct) =>
            {
                callCount++;
                return new ValueTask<string>("cached-value");
            });

        var result2 = await cacheService.GetOrCreateAsync(
            "key",
            (ct) =>
            {
                callCount++;
                return new ValueTask<string>("should-not-be-called");
            });

        // Assert - second call should hit cache, factory only called once
        result1.ShouldBe("cached-value");
        result2.ShouldBe("cached-value");
        callCount.ShouldBe(1);
    }

    [Fact]
    public async Task GetOrCreateAsync_WithNullValue_ReturnsNullWithoutCaching()
    {
        // Arrange
        var cache = new MemoryCache(Options.Create(new MemoryCacheOptions()));
        var options = Options.Create(new CachingOptions());
        var cacheService = new MemoryCacheService(cache, options);
        var callCount = 0;

        // Act - call twice with null, both should hit the factory
        var result1 = await cacheService.GetOrCreateAsync<string?>(
            "key",
            (ct) =>
            {
                callCount++;
                return new ValueTask<string?>(result: null);
            });

        var result2 = await cacheService.GetOrCreateAsync<string?>(
            "key",
            (ct) =>
            {
                callCount++;
                return new ValueTask<string?>(result: null);
            });

        // Assert - null values are not cached, so factory is called twice
        result1.ShouldBeNull();
        result2.ShouldBeNull();
        callCount.ShouldBe(2);
    }
}
