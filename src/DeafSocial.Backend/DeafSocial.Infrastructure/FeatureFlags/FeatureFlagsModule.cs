using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Infrastructure.Caching;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// DI module for feature flags service registration.
/// Uses ConfigCat for all environments (test SDK key for dev, production key for prod).
/// </summary>
public static class FeatureFlagsModule
{
    public static IServiceCollection AddFeatureFlags(this IServiceCollection services, IConfiguration configuration)
    {
        var options = configuration.GetSection("FeatureFlags").Get<FeatureFlagOptions>() ?? new();
        services.Configure<FeatureFlagOptions>(configuration.GetSection("FeatureFlags"));

        services.AddSingleton<IConfigCatClient>(sp =>
        {
            var logger = sp.GetRequiredService<ILogger<ConfigCatClient>>();
            var client = ConfigCatClient.Get(options.ConfigCatSdkKey);
            logger.LogInformation("Feature flags: Using ConfigCat");
            return client;
        });

        services.AddSingleton<IFeatureFlagService>(sp =>
            new ConfigCatFeatureFlagService(
                sp.GetRequiredService<IConfigCatClient>(),
                sp.GetRequiredService<ICacheService>(),
                sp.GetRequiredService<ILogger<ConfigCatFeatureFlagService>>()));

        return services;
    }
}
