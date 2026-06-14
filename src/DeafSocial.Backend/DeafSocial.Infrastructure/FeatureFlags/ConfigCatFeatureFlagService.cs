using ConfigCat.Client;
using DeafSocial.Domain.Abstractions.Services;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// ConfigCat-based feature flag service for remote flag management.
/// Provides user-specific targeting and real-time flag updates with MemoryCache layer.
/// Falls back to LocalFallbackFlags (from config) when ConfigCat has no value for a flag.
/// </summary>
public sealed class ConfigCatFeatureFlagService : IFeatureFlagService
{
    private readonly IConfigCatClient _configCatClient;
    private readonly ICacheService _cacheService;
    private readonly IOptions<FeatureFlagOptions> _options;
    private readonly ILogger<ConfigCatFeatureFlagService> _logger;

    public ConfigCatFeatureFlagService(
        IConfigCatClient configCatClient,
        ICacheService cacheService,
        IOptions<FeatureFlagOptions> options,
        ILogger<ConfigCatFeatureFlagService> logger)
    {
        _configCatClient = configCatClient ?? throw new ArgumentNullException(nameof(configCatClient));
        _cacheService = cacheService ?? throw new ArgumentNullException(nameof(cacheService));
        _options = options ?? throw new ArgumentNullException(nameof(options));
        _logger = logger ?? throw new ArgumentNullException(nameof(logger));
    }

    public async Task<bool> IsEnabledAsync(string featureName, Guid userId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(featureName);

        try
        {
            var fallback = _options.Value.LocalFallbackFlags.GetValueOrDefault(featureName, false);
            var cacheKey = $"feature:{featureName}:{userId}";
            return await _cacheService.GetOrCreateAsync(
                cacheKey,
                async (ct) =>
                {
                    var user = new User(userId.ToString());
                    return await _configCatClient.GetValueAsync(featureName, fallback, user, ct);
                });
        }
        catch (Exception ex)
        {
            _logger.LogError(ex,
                "Error retrieving feature flag '{FeatureName}' for user {UserId} from ConfigCat. Defaulting to false.",
                featureName, userId);
            return _options.Value.LocalFallbackFlags.GetValueOrDefault(featureName, false);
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
                        // Seed from local fallbacks so flags not yet defined in ConfigCat
                        // still surface with a sane default (mirrors IsEnabledAsync). ConfigCat
                        // values, when present, override the fallback below.
                        var boolFlags = new Dictionary<string, bool>(_options.Value.LocalFallbackFlags);

                        var allFlags = await _configCatClient.GetAllValuesAsync(user, ct);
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
                "Error retrieving all feature flags for user {UserId} from ConfigCat. Returning local fallback flags.",
                userId);
            return new Dictionary<string, bool>(_options.Value.LocalFallbackFlags);
        }
    }
}
