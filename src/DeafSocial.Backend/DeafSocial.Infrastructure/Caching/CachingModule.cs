using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.Caching;

/// <summary>
/// DI module for MemoryCache registration and configuration.
/// </summary>
public static class CachingModule
{
    /// <summary>
    /// Adds MemoryCache, caching options, and cache service to the service collection.
    /// </summary>
    public static IServiceCollection AddCachingModule(this IServiceCollection services, IConfiguration configuration)
    {
        // Configure caching options from config
        services.Configure<CachingOptions>(configuration.GetSection("Caching"));

        // Register MemoryCache
        services.AddMemoryCache();

        // Register cache service
        services.AddSingleton<ICacheService, MemoryCacheService>();

        return services;
    }
}
