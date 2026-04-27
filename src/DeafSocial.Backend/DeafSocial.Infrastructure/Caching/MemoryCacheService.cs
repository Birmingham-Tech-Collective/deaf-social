using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.Caching;

/// <summary>
/// Simple MemoryCache-based implementation for typed caching with TTL.
/// Only caches non-null results to avoid poisoning the cache with negative lookups.
/// </summary>
public sealed class MemoryCacheService : ICacheService
{
    private readonly IMemoryCache _cache;
    private readonly CachingOptions _options;

    public MemoryCacheService(IMemoryCache cache, IOptions<CachingOptions> options)
    {
        _cache = cache ?? throw new ArgumentNullException(nameof(cache));
        _options = options?.Value ?? throw new ArgumentNullException(nameof(options));
    }

    public async Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, ValueTask<T>> factory)
    {
        if (_cache.TryGetValue(key, out T? cachedValue))
        {
            return cachedValue!;
        }

        var result = await factory(CancellationToken.None);

        // Only cache non-null results to avoid poisoning cache with negative lookups
        if (result != null)
        {
            _cache.Set(key, result, new MemoryCacheEntryOptions
            {
                AbsoluteExpirationRelativeToNow = _options.Ttl
            });
        }

        return result;
    }
}
