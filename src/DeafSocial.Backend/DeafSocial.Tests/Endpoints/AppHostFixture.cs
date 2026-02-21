using Aspire.Hosting;
using Aspire.Hosting.Testing;
using DeafSocial.Api.Auth;
using System.Net;

namespace DeafSocial.Tests.Endpoints;

public sealed class AppHostFixture : IAsyncLifetime
{
    public static readonly Guid TestUserSub = Guid.NewGuid();
    public const string TestUserEmail = "test.user@example.com";
    public const string TestUserName = "Test User";
    public const string TestUserDisplayName = "Test User";

    private DistributedApplication? _app;

    public HttpClient ApiClient { get; private set; } = default!;

    public async ValueTask InitializeAsync()
    {
        var appHost = await DistributedApplicationTestingBuilder.CreateAsync<Projects.DeafSocial_Backend_AppHost>(
        [
            "Auth:Mode=Test"
        ]);

        _app = await appHost.BuildAsync();
        await _app.StartAsync();
        ApiClient = _app.CreateHttpClient("api");
        ApiClient.DefaultRequestHeaders.Add(TestAuthHandler.SubHeader, TestUserSub.ToString());

        await WaitForHealthyApi(ApiClient);
        await EnsureTestUser(ApiClient);
    }

    public async ValueTask DisposeAsync()
    {
        ApiClient.Dispose();

        if (_app is not null)
        {
            await _app.DisposeAsync();
        }
    }

    private static async Task WaitForHealthyApi(HttpClient client)
    {
        for (var i = 0; i < 30; i++)
        {
            try
            {
                var healthResponse = await client.GetAsync("/health");
                if (healthResponse.StatusCode == HttpStatusCode.OK)
                {
                    return;
                }
            }
            catch
            {
            }

            await Task.Delay(TimeSpan.FromSeconds(1));
        }

        throw new TimeoutException("API did not become healthy within 30 seconds.");
    }

    private static async Task EnsureTestUser(HttpClient client)
    {
        for (var i = 0; i < 30; i++)
        {
            try
            {
                var meResponse = await client.GetAsync("/me", TestContext.Current.CancellationToken);
                if (meResponse.StatusCode == HttpStatusCode.OK)
                {
                    return;
                }
            }
            catch
            {
            }

            await Task.Delay(TimeSpan.FromSeconds(1));
        }

        throw new TimeoutException("Failed to initialize test user via /me within 30 seconds.");
    }
}
