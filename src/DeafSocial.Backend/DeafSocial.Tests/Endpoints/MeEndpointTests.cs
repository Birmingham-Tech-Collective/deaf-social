using Shouldly;
using System.Net;
using System.Net.Http.Json;

namespace DeafSocial.Tests.Endpoints;

[Collection(nameof(AppHostCollection))]
public class MeEndpointTests(AppHostFixture fixture)
{
    [Fact]
    public async Task Me_ReturnsConfiguredTestUser_WhenRunningViaAppHost()
    {
        // Act
        var response = await fixture
            .ApiClient
            .GetAsync("/me", TestContext.Current.CancellationToken);
        
        // Assert
        response.StatusCode.ShouldBe(HttpStatusCode.OK);

        var payload = await response
            .Content
            .ReadFromJsonAsync<MeResponse>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Name.ShouldBe(AppHostFixture.TestUserName);
        payload.Email.ShouldBe(AppHostFixture.TestUserEmail);
    }

    private sealed class MeResponse
    {
        public Guid Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Email { get; set; } = string.Empty;
    }
}
