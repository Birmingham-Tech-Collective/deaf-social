using Ardalis.GuardClauses;
using DeafSocial.Api.Endpoints.EndpointAttributes;
using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using Microsoft.AspNetCore.Authentication;
using System.Net.Http.Headers;
using System.Security.Claims;

namespace DeafSocial.Api.Endpoints;

public static class MeEndpoints
{
    public static void MapMeEndpoints(this WebApplication app)
    {

        app.MapGet("/me", async (
            ClaimsPrincipal principal,
            HttpContext http,
            ICognitoService cognitoService,
            IUserRepository userRepository) =>
        {
            var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier)
                     ?? principal.FindFirstValue("sub");

            Guard.Against.NullOrWhiteSpace(sub, nameof(sub));

            // Grab the raw bearer token that your client used to call this API
            var accessToken = await http.GetTokenAsync("access_token");
            Guard.Against.NullOrWhiteSpace(accessToken, nameof(accessToken));

            var existing = await userRepository.GetByCognitoSub(Guid.Parse(sub));

            if (existing is null)
            {
                var userInfo = await cognitoService.GetUserInfo(accessToken);

                var email = userInfo.Email ?? "";
                var name = userInfo.Name ?? userInfo.GivenName ?? "";
                var displayName = userInfo.PreferredUsername
                                  ?? principal.FindFirstValue("username")
                                  ?? name;
                existing ??= await userRepository.AddUser(name, email, Guid.Parse(sub), displayName);
            }

            return Results.Ok(new { existing.Id, existing.Name, existing.Email });
        })
        .RequireAuthorization()
        .WithMetadata(new ExcludeUserMiddlewareAttribute());
    }
}

