using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;

namespace DeafSocial.Api.Auth;

public static class AuthModule
{
    public static IServiceCollection RegisterAuth(this IServiceCollection services, IConfiguration configuration)
    {
        var authMode = configuration["Auth:Mode"] ?? "Cognito";

        if(authMode == "dev")
        {
            services
                .AddAuthentication("DevAuth")
                .AddScheme<AuthenticationSchemeOptions, DevAuthHandler>("DevAuth", _ => { });
            services.AddAuthorization();
        }
        else
        {

            services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
                .AddJwtBearer(options =>
                {
                    options.Authority = configuration["Auth:Issuer"];
                    options.TokenValidationParameters = new Microsoft.IdentityModel.Tokens.TokenValidationParameters
                    {
                        ValidateIssuer = true,
                        ValidateAudience = true,
                        ValidAudience = configuration["Auth:Audience"],
                        ValidateLifetime = true
                    };
                });
            services.AddAuthorization();

        }
        return services;
    }
}
