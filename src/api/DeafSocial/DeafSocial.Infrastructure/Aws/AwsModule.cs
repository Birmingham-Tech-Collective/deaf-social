using Amazon.SecretsManager;
using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Amazon.Extensions.NETCore.Setup;

namespace DeafSocial.Infrastructure.Aws;

public static class AwsModule
{
    public static IServiceCollection AddAwsModule(this IServiceCollection services)
    {
        services.AddOptions<AwsSettings>("AwsSettings");

        services.AddDefaultAWSOptions(new AWSOptions
        {
            Region = Amazon.RegionEndpoint.EUWest2
        });
        services.AddAWSService<IAmazonSecretsManager>();
        services.AddSingleton<ISecretsManagerClient, SecretsManagerClient>();
        return services;
    }
}
