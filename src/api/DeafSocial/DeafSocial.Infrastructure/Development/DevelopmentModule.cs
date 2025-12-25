using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.Development;

public static class DevelopmentModule
{
    public static IServiceCollection AddDevelopmentModule(this IServiceCollection services)
    {
        services.AddSingleton<ISecretsManagerClient, LocalDevSecretManager>();
        return services;
    }
}
