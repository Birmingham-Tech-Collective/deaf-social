using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using System.Security.Claims;
using System.Text.Encodings.Web;

namespace DeafSocial.Api.Auth;

public sealed class TestAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public const string SchemeName = "TestAuth";
    public const string SubHeader = "X-Test-Sub";

    private readonly IOptions<AuthOptions> _authOptions;

    public TestAuthHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder,
        IOptions<AuthOptions> authOptions)
        : base(options, logger, encoder)
    {
        _authOptions = authOptions;
    }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        var testUser = _authOptions.Value.TestUser;
        var subValue = Request.Headers[SubHeader].ToString();
        if (string.IsNullOrWhiteSpace(subValue))
        {
            subValue = testUser.Sub;
        }

        if (!Guid.TryParse(subValue, out var sub))
        {
            return Task.FromResult(AuthenticateResult.Fail("Invalid test user sub. Provide a valid GUID via X-Test-Sub or Auth:TestUser:Sub."));
        }

        var claims = new List<Claim>
        {
            new("sub", sub.ToString()),
            new(ClaimTypes.NameIdentifier, sub.ToString()),
            new("email", testUser.Email),
            new("name", testUser.Name),
            new("preferred_username", testUser.DisplayName),
        };

        var identity = new ClaimsIdentity(claims, authenticationType: SchemeName);
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, SchemeName);

        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
