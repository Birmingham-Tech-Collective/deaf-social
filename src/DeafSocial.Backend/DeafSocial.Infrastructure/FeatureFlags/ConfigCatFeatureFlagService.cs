using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// ConfigCat-based feature flag service for remote flag management.
/// Provides user-specific targeting and real-time flag updates.
/// </summary>
public sealed class ConfigCatFeatureFlagService : IFeatureFlagService
{
    private readonly IConfigCatClient _configCatClient;
    private readonly ILogger<ConfigCatFeatureFlagService> _logger;

    public ConfigCatFeatureFlagService(
        IConfigCatClient configCatClient,
        ILogger<ConfigCatFeatureFlagService> logger)
    {
        _configCatClient = configCatClient ?? throw new ArgumentNullException(nameof(configCatClient));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<bool> IsEnabledAsync(string featureName, Guid userId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(featureName);

        try
        {
            // Use ConfigCat with user identifier for targeting
            // ConfigCatClient methods are synchronous, so we wrap in Task.Run
            var user = new User(userId.ToString());
            var value = await Task.Run(() =>
                _configCatClient.GetValue(featureName, false, user));
            return value;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "Error retrieving feature flag '{FeatureName}' for user {UserId} from ConfigCat. Defaulting to false.",
                featureName, userId);
            return false;
        }
    }

    public async Task<Dictionary<string, bool>> GetAllFeaturesAsync(Guid userId)
    {
        try
        {
            var user = new User(userId.ToString());
            var allFlags = await Task.Run(() =>
                _configCatClient.GetAllValues(user));

            // Filter to boolean flags only
            var boolFlags = new Dictionary<string, bool>();
            if (allFlags != null)
            {
                foreach (var kvp in allFlags)
                {
                    if (kvp.Value is bool boolValue)
                    {
                        boolFlags[kvp.Key] = boolValue;
                    }
                }
            }
            return boolFlags;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "Error retrieving all feature flags for user {UserId} from ConfigCat. Returning empty dictionary.",
                userId);
            return new Dictionary<string, bool>();
        }
    }
}
