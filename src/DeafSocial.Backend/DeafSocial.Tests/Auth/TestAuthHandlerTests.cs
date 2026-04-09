using DeafSocial.Api.Auth;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;
using System.Security.Claims;

namespace DeafSocial.Tests.Auth;

public class TestAuthHandlerTests
{
    [Fact]
    public async Task AuthenticateAsync_ReturnsConfiguredIdentityClaims()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddOptions();
        services.Configure<AuthOptions>(options =>
        {
            options.Mode = AuthModes.Test;
            options.TestUser.Sub = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
            options.TestUser.Email = "auth.test@example.com";
            options.TestUser.Name = "Auth Test";
            options.TestUser.DisplayName = "Auth Display";
        });

        services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = TestAuthHandler.SchemeName;
                options.DefaultChallengeScheme = TestAuthHandler.SchemeName;
            })
            .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, _ => { });

        var provider = services.BuildServiceProvider();
        var authService = provider.GetRequiredService<IAuthenticationService>();
        var httpContext = new DefaultHttpContext { RequestServices = provider };

        var result = await authService.AuthenticateAsync(httpContext, TestAuthHandler.SchemeName);

        result.Succeeded.ShouldBeTrue();
        result.Principal.ShouldNotBeNull();
        result.Principal!.FindFirstValue("sub").ShouldBe("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        result.Principal.FindFirstValue(ClaimTypes.NameIdentifier).ShouldBe("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
        result.Principal.FindFirstValue("email").ShouldBe("auth.test@example.com");
        result.Principal.FindFirstValue("name").ShouldBe("Auth Test");
        result.Principal.FindFirstValue("preferred_username").ShouldBe("Auth Display");
    }

    [Fact]
    public async Task AuthenticateAsync_WithInvalidSub_FailsAuthentication()
    {
        var services = new ServiceCollection();
        services.AddLogging();
        services.AddOptions();
        services.Configure<AuthOptions>(options =>
        {
            options.Mode = AuthModes.Test;
            options.TestUser.Sub = "bad-guid";
            options.TestUser.Email = "auth.test@example.com";
            options.TestUser.Name = "Auth Test";
            options.TestUser.DisplayName = "Auth Display";
        });

        services.AddAuthentication(options =>
            {
                options.DefaultAuthenticateScheme = TestAuthHandler.SchemeName;
                options.DefaultChallengeScheme = TestAuthHandler.SchemeName;
            })
            .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, _ => { });

        var provider = services.BuildServiceProvider();
        var authService = provider.GetRequiredService<IAuthenticationService>();
        var httpContext = new DefaultHttpContext { RequestServices = provider };

        var result = await authService.AuthenticateAsync(httpContext, TestAuthHandler.SchemeName);

        result.Succeeded.ShouldBeFalse();
    }
}
