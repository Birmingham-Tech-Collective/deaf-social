using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Infrastructure.Aws;

public static class AwsModule
{
    public static IServiceCollection AddAwsModule(this IServiceCollection services)
    {
        services.AddOptions<AwsSettings>("AwsSettings");
        services.AddSingleton<ISecretsManagerClient, SecretsManagerClient>();
        return services;
    }
}
