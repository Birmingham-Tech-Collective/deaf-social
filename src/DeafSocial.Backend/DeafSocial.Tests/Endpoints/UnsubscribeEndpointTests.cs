using DeafSocial.Domain.Models;
using Shouldly;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;

namespace DeafSocial.Tests.Endpoints;

[Collection(nameof(AppHostCollection))]
public class UnsubscribeEndpointTests(AppHostFixture fixture)
{
    [Fact]
    public async Task Unsubscribe_WithInvalidToken_ReturnsUnauthorized()
    {
        var userId = Guid.NewGuid();
        var response = await fixture.ApiClient.GetAsync(
            $"/unsubscribe?userId={userId}&token=not-a-valid-token",
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Unsubscribe_WithValidToken_ReturnsOk()
    {
        // Get the real user ID for the test user (created in fixture setup)
        var meResponse = await fixture.ApiClient.GetAsync("/me", TestContext.Current.CancellationToken);
        meResponse.EnsureSuccessStatusCode();
        var me = await meResponse.Content.ReadFromJsonAsync<MeResponse>(TestContext.Current.CancellationToken);
        me.ShouldNotBeNull();

        // Compute token using the empty UnsubscribeSecret configured in appsettings.json for tests
        var token = ComputeToken(me!.Id, secret: "");

        var response = await fixture.ApiClient.GetAsync(
            $"/unsubscribe?userId={me.Id}&token={Uri.EscapeDataString(token)}",
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
    }

    [Fact]
    public async Task Unsubscribe_WithValidTokenForUnknownUser_ReturnsNotFound()
    {
        var unknownId = Guid.NewGuid();
        var token = ComputeToken(unknownId, secret: "");

        var response = await fixture.ApiClient.GetAsync(
            $"/unsubscribe?userId={unknownId}&token={Uri.EscapeDataString(token)}",
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    private static string ComputeToken(Guid userId, string secret)
    {
        var key = Encoding.UTF8.GetBytes(secret);
        var data = Encoding.UTF8.GetBytes(userId.ToString());
        var hash = HMACSHA256.HashData(key, data);
        return Convert.ToBase64String(hash)
            .Replace('+', '-')
            .Replace('/', '_')
            .TrimEnd('=');
    }

    // Minimal projection used only to get the user's DB ID
    private sealed record MeResponse(Guid Id);
}
