using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Infrastructure.Caching;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Options;
using Moq;
using Shouldly;
using Xunit;

namespace DeafSocial.Tests.Caching;

public class HybridCacheServiceTests
{
    [Fact]
    public async Task GetOrCreateAsync_DelegatesCallToHybridCache()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);
        var key = "test-key";
        var expectedValue = "cached-value";

        mockCache
            .Setup(c => c.GetOrCreateAsync(
                key,
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()))
            .Returns(new ValueTask<string>(expectedValue));

        // Act
        var result = await cacheService.GetOrCreateAsync(
            key,
            (ct) => new ValueTask<string>(expectedValue));

        // Assert
        result.ShouldBe(expectedValue);
        mockCache.Verify(
            c => c.GetOrCreateAsync(
                key,
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task GetOrCreateAsync_UsesConfiguredTtl()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        var ttl = TimeSpan.FromSeconds(60);
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = ttl });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);
        var key = "test-key";

        mockCache
            .Setup(c => c.GetOrCreateAsync(
                It.IsAny<string>(),
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()))
            .Returns(new ValueTask<string>("value"));

        // Act
        await cacheService.GetOrCreateAsync(
            key,
            (ct) => new ValueTask<string>("value"));

        // Assert
        mockCache.Verify(
            c => c.GetOrCreateAsync(
                It.IsAny<string>(),
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.Is<HybridCacheEntryOptions?>(opts => opts != null && opts.Expiration == ttl),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    [Fact]
    public async Task GetOrCreateAsync_WithDifferentKeys_UsesSeparateCacheEntries()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);

        mockCache
            .Setup(c => c.GetOrCreateAsync(
                "key1",
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()))
            .Returns(new ValueTask<string>("value1"));

        mockCache
            .Setup(c => c.GetOrCreateAsync(
                "key2",
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()))
            .Returns(new ValueTask<string>("value2"));

        // Act
        var result1 = await cacheService.GetOrCreateAsync(
            "key1",
            (ct) => new ValueTask<string>("value1"));

        var result2 = await cacheService.GetOrCreateAsync(
            "key2",
            (ct) => new ValueTask<string>("value2"));

        // Assert
        result1.ShouldBe("value1");
        result2.ShouldBe("value2");
        mockCache.Verify(
            c => c.GetOrCreateAsync(
                It.IsAny<string>(),
                It.IsAny<Func<CancellationToken, ValueTask<string>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()),
            Times.Exactly(2));
    }

    [Fact]
    public async Task GetOrCreateAsync_WithComplexType_DelegatesCorrectly()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);
        var key = "dict-key";
        var expectedDict = new Dictionary<string, bool>
        {
            { "feature1", true },
            { "feature2", false }
        };

        mockCache
            .Setup(c => c.GetOrCreateAsync(
                key,
                It.IsAny<Func<CancellationToken, ValueTask<Dictionary<string, bool>>>>(),
                It.IsAny<HybridCacheEntryOptions?>(),
                It.IsAny<IEnumerable<string>?>(),
                It.IsAny<CancellationToken>()))
            .Returns(new ValueTask<Dictionary<string, bool>>(expectedDict));

        // Act
        var result = await cacheService.GetOrCreateAsync(
            key,
            (ct) => new ValueTask<Dictionary<string, bool>>(expectedDict));

        // Assert
        result.ShouldBeSameAs(expectedDict);
    }

    [Fact]
    public async Task GetOrCreateAsync_ThrowsOnNullKey()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);

        // Act & Assert
        await Should.ThrowAsync<ArgumentNullException>(async () =>
            await cacheService.GetOrCreateAsync(
                null!,
                (ct) => new ValueTask<string>("value")));
    }

    [Fact]
    public async Task GetOrCreateAsync_ThrowsOnNullFactory()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        var cacheService = new HybridCacheService(mockCache.Object, mockOptions.Object);

        // Act & Assert
        await Should.ThrowAsync<ArgumentNullException>(async () =>
            await cacheService.GetOrCreateAsync<string>(
                "key",
                null!));
    }

    [Fact]
    public void HybridCacheService_ThrowsOnNullCache()
    {
        // Arrange
        var mockOptions = new Mock<IOptions<CachingOptions>>();
        mockOptions.Setup(o => o.Value).Returns(new CachingOptions { Ttl = TimeSpan.FromSeconds(60) });

        // Act & Assert
        Should.Throw<ArgumentNullException>(() => new HybridCacheService(null!, mockOptions.Object));
    }

    [Fact]
    public void HybridCacheService_ThrowsOnNullOptions()
    {
        // Arrange
        var mockCache = new Mock<HybridCache>();

        // Act & Assert
        Should.Throw<ArgumentNullException>(() => new HybridCacheService(mockCache.Object, null!));
    }
}
