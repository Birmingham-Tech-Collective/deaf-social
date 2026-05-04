using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Infrastructure.Aws;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.Development;

public static class DevelopmentModule
{
    public static IServiceCollection AddDevelopmentModule(this IServiceCollection services, IConfiguration config)
    {
        services.AddSingleton<ISecretsManagerClient, LocalDevSecretManager>();
        services.AddScoped<DevEventSeeder>();

        services.AddOptions<EmailSettings>()
            .Bind(config.GetSection("EmailSettings"));
        services.AddSingleton<IEmailService, LogOnlyEmailService>();
        services.AddSingleton<IUnsubscribeTokenService, UnsubscribeTokenService>();

        return services;
    }
}
