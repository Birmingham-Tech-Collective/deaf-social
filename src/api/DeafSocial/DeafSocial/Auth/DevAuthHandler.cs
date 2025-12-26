using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;
using System.Security.Claims;
using System.Text.Encodings.Web;

namespace DeafSocial.Api.Auth;

public sealed class DevAuthHandler : AuthenticationHandler<AuthenticationSchemeOptions>
{
    public DevAuthHandler(
        IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger,
        UrlEncoder encoder)
        : base(options, logger, encoder) { }

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        // Optional: allow overriding via headers for quick testing
        // e.g. X-Dev-Sub: "11111111-1111-1111-1111-111111111111"
        //      X-Dev-Email: "shyam@example.com"
        //      X-Dev-Name: "Shyam"
        var sub = Request.Headers["X-Dev-Sub"].ToString();
        if (string.IsNullOrWhiteSpace(sub))
            sub = "11111111-1111-1111-1111-111111111111";

        var email = Request.Headers["X-Dev-Email"].ToString();
        if (string.IsNullOrWhiteSpace(email))
            email = "dev.user@example.com";

        var name = Request.Headers["X-Dev-Name"].ToString();
        if (string.IsNullOrWhiteSpace(name))
            name = "Dev User";

        var claims = new List<Claim>
        {
            new("sub", sub),
            new("email", email),
            new("name", name),
            new("preferred_username", name),
        };

        var identity = new ClaimsIdentity(claims, authenticationType: "DevAuth");
        var principal = new ClaimsPrincipal(identity);
        var ticket = new AuthenticationTicket(principal, scheme: "DevAuth");

        return Task.FromResult(AuthenticateResult.Success(ticket));
    }
}
