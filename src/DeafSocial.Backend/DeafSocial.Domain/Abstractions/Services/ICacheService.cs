namespace DeafSocial.Domain.Abstractions.Services;

/// <summary>
/// Service for caching values with automatic TTL expiration.
/// </summary>
public interface ICacheService
{
    /// <summary>
    /// Gets a value from cache or creates it using the factory function.
    /// Uses the configured TTL from CachingOptions.
    /// </summary>
    Task<T> GetOrCreateAsync<T>(
        string key,
        Func<CancellationToken, ValueTask<T>> factory);
}
