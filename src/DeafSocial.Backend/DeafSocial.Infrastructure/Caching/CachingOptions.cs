namespace DeafSocial.Infrastructure.Caching;

/// <summary>
/// Configuration options for MemoryCache.
/// </summary>
public sealed class CachingOptions
{
    /// <summary>
    /// Time-to-live for cache entries (default: 5 minutes).
    /// </summary>
    public TimeSpan Ttl { get; set; } = TimeSpan.FromMinutes(5);
}
