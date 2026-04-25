using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Logging;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// ConfigCat-based feature flag service for remote flag management.
/// Provides user-specific targeting and real-time flag updates with HybridCache layer.
/// </summary>
public sealed class ConfigCatFeatureFlagService : IFeatureFlagService
{
    private readonly IConfigCatClient _configCatClient;
    private readonly ICacheService _cacheService;
    private readonly ILogger<ConfigCatFeatureFlagService> _logger;

    public ConfigCatFeatureFlagService(
        IConfigCatClient configCatClient,
        ICacheService cacheService,
        ILogger<ConfigCatFeatureFlagService> logger)
    {
        _configCatClient = configCatClient ?? throw new ArgumentNullException(nameof(configCatClient));
        _cacheService = cacheService ?? throw new ArgumentNullException(nameof(cacheService));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<bool> IsEnabledAsync(string featureName, Guid userId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(featureName);

        try
        {
            var cacheKey = $"feature:{featureName}:{userId}";
            return await _cacheService.GetOrCreateAsync(
                cacheKey,
                (ct) =>
                {
                    var user = new User(userId.ToString());
                    return new ValueTask<bool>(Task.Run(() =>
                        _configCatClient.GetValue(featureName, false, user), ct));
                });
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
            var cacheKey = $"features:all:{userId}";
            return await _cacheService.GetOrCreateAsync(
                cacheKey,
                (ct) =>
                {
                    var user = new User(userId.ToString());
                    return new ValueTask<Dictionary<string, bool>>(Task.Run(async () =>
                    {
                        var allFlags = await Task.Run(() =>
                            _configCatClient.GetAllValues(user), ct);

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
                    }, ct));
                });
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
