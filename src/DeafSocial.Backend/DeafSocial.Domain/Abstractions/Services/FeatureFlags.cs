namespace DeafSocial.Domain.Abstractions.Services;

/// <summary>
/// Feature flag names. Use these constants throughout the application instead of magic strings.
/// </summary>
public static class FeatureFlags
{
    /// <summary>
    /// Controls access to the entire application for authenticated users.
    /// When disabled, authenticated users receive 403 Forbidden for all API calls except auth/health endpoints.
    /// </summary>
    public const string ApplicationAccess = "ApplicationAccess";

    /// <summary>
    /// Controls the ability to create new events.
    /// When disabled, event creation returns 403 Forbidden.
    /// </summary>
    public const string CreateEvent = "CreateEvent";

    /// <summary>
    /// Controls the ability for event organisers to post updates to attendees.
    /// When disabled, posting an update returns 403 Forbidden.
    /// </summary>
    public const string CanSendUpdates = "CanSendUpdates";
}
