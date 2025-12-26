using Ardalis.GuardClauses;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using System.Security.Claims;

namespace DeafSocial.Api.Endpoints;

public static class MeEndpoints
{
    public static void MapMeEndpoints(this WebApplication app)
    {
        app.MapGet("/me", async (ClaimsPrincipal principle, IUserRepository userRepository) =>
        {
            var sub = principle.FindFirstValue("sub");

            Guard.Against.NullOrWhiteSpace(sub, nameof(sub));

            var email = principle.FindFirstValue("email") ?? "";
            var name = principle.FindFirstValue("name") ?? "";
            var displayName = principle.FindFirstValue("preferred_username")
                ?? principle.FindFirstValue("cognito:username")
                ?? name;

            var existing = await userRepository.GetByCognitoSub(sub);
            existing ??= await userRepository.AddUser(name, email, sub, displayName);
            return Results.Ok(new
            {
                existing.Id,
                existing.Name,
                existing.Email,
            });
        }).RequireAuthorization();
    }
}