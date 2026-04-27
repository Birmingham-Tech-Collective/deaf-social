using DeafSocial.Domain.Abstractions.Services;

namespace DeafSocial.Tests.Caching;

/// <summary>
/// Fake cache service for testing that bypasses caching entirely.
/// Always calls the factory function, never caches results.
/// </summary>
public sealed class NoCacheService : ICacheService
{
    public async Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, ValueTask<T>> factory)
    {
        return await factory(CancellationToken.None);
    }
}
