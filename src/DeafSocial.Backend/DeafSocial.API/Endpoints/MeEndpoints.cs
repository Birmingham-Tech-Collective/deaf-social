using Ardalis.GuardClauses;
using DeafSocial.Api.Auth;
using DeafSocial.Api.Endpoints.EndpointAttributes;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Models;
using System.Security.Claims;

namespace DeafSocial.Api.Endpoints;

public static class MeEndpoints
{
    public static void MapMeEndpoints(this WebApplication app)
    {
        app.MapGet("/me", async (
            ClaimsPrincipal principal,
            HttpContext http,
            IMeUserResolver meUserResolver) =>
        {
            Guard.Against.Null(principal, nameof(principal));
            var existing = await meUserResolver.ResolveAsync(principal, http);

            return Results.Ok(new { existing.Id, existing.Name, existing.Email });
        })
        .RequireAuthorization()
        .WithMetadata(new ExcludeUserMiddlewareAttribute());

        app.MapGet("/me/feature-flags", GetFeatureFlags)
            .RequireAuthorization()
            .WithName("GetFeatureFlags")
            .Produces<Dictionary<string, bool>>();
    }

    private static async Task<IResult> GetFeatureFlags(
        CurrentUser currentUser,
        IFeatureFlagService featureFlagService)
    {
        var flags = await featureFlagService.GetAllFeaturesAsync(currentUser.UserId);
        return Results.Ok(flags);
    }
}
