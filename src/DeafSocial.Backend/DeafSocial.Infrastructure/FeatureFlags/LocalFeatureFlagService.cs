using DeafSocial.Domain.Abstractions.Services;

namespace DeafSocial.Infrastructure.FeatureFlags;

/// <summary>
/// Local feature flag service that uses configuration-based flags.
/// No external dependencies; instant evaluation suitable for offline development.
/// </summary>
public sealed class LocalFeatureFlagService : IFeatureFlagService
{
    private readonly FeatureFlagOptions _options;

    public LocalFeatureFlagService(FeatureFlagOptions options)
    {
        _options = options ?? throw new ArgumentNullException(nameof(options));
    }

    public Task<bool> IsEnabledAsync(string featureName, Guid userId)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(featureName);

        // Check user overrides first
        if (userId != Guid.Empty && _options.UserOverrides.TryGetValue(userId.ToString(), out var userFlags))
        {
            if (userFlags.TryGetValue(featureName, out var isEnabled))
            {
                return Task.FromResult(isEnabled);
            }
        }

        // Fall back to global configuration
        var enabled = _options.LocalFallbackFlags.TryGetValue(featureName, out var globalFlag) && globalFlag;
        return Task.FromResult(enabled);
    }

    public Task<Dictionary<string, bool>> GetAllFeaturesAsync(Guid userId)
    {
        var result = new Dictionary<string, bool>(_options.LocalFallbackFlags);

        // Apply user overrides if they exist
        if (userId != Guid.Empty && _options.UserOverrides.TryGetValue(userId.ToString(), out var userFlags))
        {
            foreach (var (flagName, isEnabled) in userFlags)
            {
                result[flagName] = isEnabled;
            }
        }

        return Task.FromResult(result);
    }
}
