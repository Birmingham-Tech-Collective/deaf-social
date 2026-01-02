using Ardalis.GuardClauses;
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
            IHttpClientFactory httpClientFactory,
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
                var userInfo = await RetrieveCognitoUserInfo(httpClientFactory, accessToken);

                var email = userInfo.Email ?? "";
                var name = userInfo.Name ?? userInfo.GivenName ?? "";
                var displayName = userInfo.PreferredUsername
                                  ?? principal.FindFirstValue("username")
                                  ?? name;
                existing ??= await userRepository.AddUser(name, email, Guid.Parse(sub), displayName);
            }

            return Results.Ok(new { existing.Id, existing.Name, existing.Email });
        }).RequireAuthorization();
    }

    private static async Task<CognitoUserInfoResponse> RetrieveCognitoUserInfo(
        IHttpClientFactory httpClientFactory, 
        string accessToken)
    {
        // Call Cognito userInfo
        var client = httpClientFactory.CreateClient("CognitoUserInfo");
        var req = new HttpRequestMessage(HttpMethod.Get, "oauth2/userInfo");
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);

        var resp = await client.SendAsync(req);
        resp.EnsureSuccessStatusCode();

        var userInfo = await resp.Content.ReadFromJsonAsync<CognitoUserInfoResponse>()
                      ?? throw new Exception("Failed to parse userInfo");

        return userInfo;
    }
}

public sealed class CognitoUserInfoResponse
{
    public string? Sub { get; set; }
    public string? Email { get; set; }
    public bool? EmailVerified { get; set; }
    public string? Name { get; set; }
    public string? GivenName { get; set; }
    public string? FamilyName { get; set; }
    public string? PreferredUsername { get; set; }
}