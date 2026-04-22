using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// DI module for feature flags service registration.
/// Automatically detects and switches between ConfigCat and local-only implementations.
/// </summary>
public static class FeatureFlagsModule
{
    public static IServiceCollection AddFeatureFlags(this IServiceCollection services, IConfiguration configuration)
    {
        var options = configuration.GetSection("FeatureFlags").Get<FeatureFlagOptions>() ?? new();
        services.Configure<FeatureFlagOptions>(configuration.GetSection("FeatureFlags"));

        // Use ConfigCat if SDK key is provided; otherwise fall back to local-only service
        if (!string.IsNullOrWhiteSpace(options.ConfigCatSdkKey))
        {
            services.AddSingleton<IConfigCatClient>(sp =>
            {
                var logger = sp.GetRequiredService<ILogger<ConfigCatClient>>();
                var client = ConfigCatClient.Get(options.ConfigCatSdkKey);
                var loggerFactory = sp.GetRequiredService<ILoggerFactory>();
                logger.LogInformation("Feature flags: Using CONFIGCAT mode with SDK key");
                return client;
            });

            services.AddSingleton<IFeatureFlagService>(sp =>
                new ConfigCatFeatureFlagService(
                    sp.GetRequiredService<IConfigCatClient>(),
                    sp.GetRequiredService<ILogger<ConfigCatFeatureFlagService>>()));
        }
        else
        {
            services.AddSingleton<IFeatureFlagService>(sp =>
            {
                var logger = sp.GetRequiredService<ILogger<LocalFeatureFlagService>>();
                logger.LogInformation("Feature flags: Using LOCAL mode (no ConfigCat SDK key configured)");
                return new LocalFeatureFlagService(options);
            });
        }

        return services;
    }
}
