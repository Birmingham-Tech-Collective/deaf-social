using Amazon.SimpleEmailV2;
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

        services.AddOptions<EmailSettings>()
            .Bind(config.GetSection("EmailSettings"));
        services.AddAWSService<IAmazonSimpleEmailServiceV2>();
        services.AddSingleton<IEmailService, SesEmailService>();
        services.AddSingleton<IUnsubscribeTokenService, UnsubscribeTokenService>();

        return services;
    }
}
