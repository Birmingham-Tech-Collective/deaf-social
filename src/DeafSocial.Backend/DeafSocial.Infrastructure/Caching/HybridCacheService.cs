using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.Caching;

/// <summary>
/// Simple wrapper around HybridCache for typed, easy-to-use caching.
/// </summary>
public sealed class HybridCacheService : ICacheService
{
    private readonly HybridCache _cache;
    private readonly CachingOptions _options;

    public HybridCacheService(HybridCache cache, IOptions<CachingOptions> options)
    {
        _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        _options = options?.Value ?? throw new ArgumentNullException(nameof(options));
    }

    public async Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, ValueTask<T>> factory)
    {
        var cacheOptions = new HybridCacheEntryOptions { Expiration = _options.Ttl };
        return await _cache.GetOrCreateAsync(key, factory, cacheOptions);
    }
}
