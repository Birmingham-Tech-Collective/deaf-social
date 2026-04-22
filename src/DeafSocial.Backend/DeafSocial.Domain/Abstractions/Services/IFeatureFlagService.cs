namespace DeafSocial.Domain.Abstractions.Services;

/// <summary>
/// Service for managing feature flags to gate application access and features.
/// </summary>
public interface IFeatureFlagService
{
    /// <summary>
    /// Determines if a feature flag is enabled for a specific user.
    /// </summary>
    /// <param name="featureName">The name of the feature flag (e.g., "ApplicationAccess", "CreateEvent")</param>
    /// <param name="userId">The user ID for user-specific targeting (optional, can be empty for global flags)</param>
    /// <returns>True if the feature is enabled for the user; false otherwise</returns>
    Task<bool> IsEnabledAsync(string featureName, Guid userId);

    /// <summary>
    /// Gets all feature flags and their status for a specific user.
    /// </summary>
    /// <param name="userId">The user ID for user-specific targeting</param>
    /// <returns>Dictionary of feature flag names to their enabled status</returns>
    Task<Dictionary<string, bool>> GetAllFeaturesAsync(Guid userId);
}
