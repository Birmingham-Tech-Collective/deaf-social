using Ardalis.GuardClauses;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.Extensions.Options;
using System.Security.Claims;

namespace DeafSocial.Api.Auth;

public sealed class TestMeUserResolver(
    IUserRepository userRepository,
    IOptions<AuthOptions> authOptions) : IMeUserResolver
{
    public async Task<User> ResolveAsync(ClaimsPrincipal principal, HttpContext httpContext)
    {
        _ = httpContext;

        var cognitoSub = GetCognitoSub(principal);
        var existing = await userRepository.GetByCognitoSub(cognitoSub);
        if (existing is not null)
        {
            return existing;
        }

        var email = principal.FindFirstValue("email")
                    ?? authOptions.Value.TestUser.Email;
        var name = principal.FindFirstValue("name")
                   ?? authOptions.Value.TestUser.Name;
        var displayName = principal.FindFirstValue("preferred_username")
                          ?? authOptions.Value.TestUser.DisplayName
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
