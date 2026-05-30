namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// Configuration options for feature flags.
/// </summary>
public sealed class FeatureFlagOptions
{
    /// <summary>
    /// ConfigCat SDK key for remote feature flag management.
    /// When empty, local fallback flags are used instead.
    /// </summary>
    public string ConfigCatSdkKey { get; set; } = "";

    /// <summary>
    /// Default feature flags used when ConfigCat is unavailable or not configured.
    /// </summary>
    public Dictionary<string, bool> LocalFallbackFlags { get; set; } = new()
    {
        { "ApplicationAccess", true },
        { "CreateEvent", true },
        { "CanSendUpdates", true }
    };

    /// <summary>
    /// User-specific feature flag overrides for testing and targeting.
    /// Format: { "user-id-guid": { "FeatureName": true/false } }
    /// </summary>
    public Dictionary<string, Dictionary<string, bool>> UserOverrides { get; set; } = new();
}
