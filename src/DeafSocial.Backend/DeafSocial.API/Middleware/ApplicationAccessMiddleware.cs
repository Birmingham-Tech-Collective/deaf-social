using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Models;

namespace DeafSocial.Api.Middleware;

// Use FeatureFlags.ApplicationAccess constant instead of magic string
using static DeafSocial.Domain.Abstractions.Services.FeatureFlags;

/// <summary>
/// Middleware that enforces the ApplicationAccess feature flag for authenticated users.
/// Allows public endpoints (health, auth, swagger) to bypass the check.
/// </summary>
public sealed class ApplicationAccessMiddleware(
    IFeatureFlagService featureFlagService,
    ILogger<ApplicationAccessMiddleware> logger) : IMiddleware
{
    private static readonly HashSet<string> PublicPaths = new(StringComparer.OrdinalIgnoreCase)
    {
        "/health",
        "/alive",
        "/db-health",
        "/swagger",
        "/auth"
    };

    public async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        var path = context.Request.Path.Value ?? "";

        // Skip ApplicationAccess check for public endpoints
        if (PublicPaths.Any(p => path.StartsWith(p, StringComparison.OrdinalIgnoreCase)))
        {
            await next(context);
            return;
        }

        // Get current user from DI container at request time
        var currentUser = context.RequestServices.GetService<CurrentUser>();

        // Only enforce access control for authenticated users
        if (currentUser?.IsAuthenticated == true)
        {
            var isApplicationAccessEnabled = await featureFlagService.IsEnabledAsync(ApplicationAccess, currentUser.UserId);

            if (!isApplicationAccessEnabled)
            {
                logger.LogWarning(
                    "Access denied for user {UserId}: ApplicationAccess feature flag is disabled. Path: {Path} {Method}",
                    currentUser.UserId, context.Request.Path, context.Request.Method);

                context.Response.StatusCode = StatusCodes.Status403Forbidden;
                context.Response.ContentType = "application/json";

                await context.Response.WriteAsJsonAsync(new
                {
                    error = "Access denied",
                    message = "Your access to this application has been restricted"
                });
                return;
            }
        }

        await next(context);
    }
}
