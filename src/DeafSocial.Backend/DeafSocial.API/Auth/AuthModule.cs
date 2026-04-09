using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace DeafSocial.Api.Auth;

public static class AuthModule
{
    public static IServiceCollection AddAuth(this IServiceCollection services, IConfiguration configuration)
    {
        var authSection = configuration.GetSection("Auth");
        services.Configure<AuthOptions>(authSection);

        var authOptions = authSection.Get<AuthOptions>() ?? new AuthOptions();
        var mode = authOptions.Mode?.Trim();

        if (AuthModes.IsTestMode(mode))
        {
            ValidateTestAuthOptions(authOptions);
            services.AddScoped<IMeUserResolver, TestMeUserResolver>();

            services.AddAuthentication(options =>
                {
                    options.DefaultAuthenticateScheme = TestAuthHandler.SchemeName;
                    options.DefaultChallengeScheme = TestAuthHandler.SchemeName;
                    options.DefaultScheme = TestAuthHandler.SchemeName;
                })
                .AddScheme<AuthenticationSchemeOptions, TestAuthHandler>(TestAuthHandler.SchemeName, _ => { });
        }
        else if (string.IsNullOrWhiteSpace(mode) || string.Equals(mode, AuthModes.Cognito, StringComparison.OrdinalIgnoreCase))
        {
            ValidateCognitoAuthOptions(authOptions);
            services.AddScoped<IMeUserResolver, CognitoMeUserResolver>();

            services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.Authority = authOptions.Issuer;
                    options.TokenValidationParameters = new TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidIssuer = authOptions.Issuer,
                        ValidateAudience = false,
                        ValidateLifetime = true
                    };
                });
        }
        else
        {
            throw new InvalidOperationException(
                $"Unsupported auth mode '{authOptions.Mode}'. Supported values: '{AuthModes.Cognito}', '{AuthModes.Test}'.");
        }

        services.AddAuthorization();
        return services;
    }

    private static void ValidateCognitoAuthOptions(AuthOptions options)
    {
        if (string.IsNullOrWhiteSpace(options.Issuer))
        {
            throw new InvalidOperationException("Missing Auth:Issuer for Cognito auth mode.");
        }
    }

    private static void ValidateTestAuthOptions(AuthOptions options)
    {
        if (!Guid.TryParse(options.TestUser.Sub, out _))
        {
            throw new InvalidOperationException("Invalid Auth:TestUser:Sub value. Expected GUID.");
        }

        if (string.IsNullOrWhiteSpace(options.TestUser.Email))
        {
            throw new InvalidOperationException("Missing Auth:TestUser:Email for test auth mode.");
        }

        if (string.IsNullOrWhiteSpace(options.TestUser.Name))
        {
            throw new InvalidOperationException("Missing Auth:TestUser:Name for test auth mode.");
        }
    }
}
