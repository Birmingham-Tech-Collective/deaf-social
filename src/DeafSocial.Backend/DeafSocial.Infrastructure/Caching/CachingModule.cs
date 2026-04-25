using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.Caching;

/// <summary>
/// DI module for HybridCache registration and configuration.
/// </summary>
public static class CachingModule
{
    /// <summary>
    /// Adds HybridCache, caching options, and cache service to the service collection.
    /// </summary>
    public static IServiceCollection AddCachingModule(this IServiceCollection services, IConfiguration configuration)
    {
        // Configure caching options from config
        services.Configure<CachingOptions>(configuration.GetSection("Caching"));

        // Register HybridCache
        services.AddHybridCache();

        // Register cache service wrapper
        services.AddSingleton<ICacheService, HybridCacheService>();

        return services;
    }
}
