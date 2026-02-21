using Ardalis.GuardClauses;
using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.AspNetCore.Authentication;
using System.Security.Claims;

namespace DeafSocial.Api.Auth;

public sealed class CognitoMeUserResolver(
    IUserRepository userRepository,
    ICognitoService cognitoService) : IMeUserResolver
{
    public async Task<User> ResolveAsync(ClaimsPrincipal principal, HttpContext httpContext)
    {
        var cognitoSub = GetCognitoSub(principal);
        var existing = await userRepository.GetByCognitoSub(cognitoSub);
        if (existing is not null)
        {
            return existing;
        }

        var accessToken = await httpContext.GetTokenAsync("access_token");
        Guard.Against.NullOrWhiteSpace(accessToken, nameof(accessToken));

        var userInfo = await cognitoService.GetUserInfo(accessToken);

        var email = userInfo.Email ?? "";
        var name = userInfo.Name ?? userInfo.GivenName ?? "";
        var displayName = userInfo.PreferredUsername
                          ?? principal.FindFirstValue("username")
                          ?? name;

        return await userRepository.AddUser(name, email, cognitoSub, displayName);
    }

    private static Guid GetCognitoSub(ClaimsPrincipal principal)
    {
        var sub = principal.FindFirstValue(ClaimTypes.NameIdentifier)
                  ?? principal.FindFirstValue("sub");

        Guard.Against.NullOrWhiteSpace(sub, nameof(sub));

        if (!Guid.TryParse(sub, out var cognitoSub))
        {
            throw new ArgumentException($"User id claim was not a Guid: '{sub}'.");
        }

        return cognitoSub;
    }
}
