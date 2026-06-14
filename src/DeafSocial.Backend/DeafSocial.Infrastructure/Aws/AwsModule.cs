using Amazon.SimpleSystemsManagement;
using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Amazon.Extensions.NETCore.Setup;
using Microsoft.Extensions.Configuration;

namespace DeafSocial.Infrastructure.Aws;

public static class AwsModule
{
    public static IServiceCollection AddAwsModule(this IServiceCollection services, IConfiguration config)
    {
        services.AddOptions<AwsSettings>()
            .Bind(config.GetSection("AwsSettings"));

        services.AddDefaultAWSOptions(new AWSOptions
        {
            Region = Amazon.RegionEndpoint.EUWest2
        });
        services.AddAWSService<IAmazonSimpleSystemsManagement>();
        services.AddSingleton<ISecretsManagerClient, SsmParameterClient>();

        return services;
    }
}
