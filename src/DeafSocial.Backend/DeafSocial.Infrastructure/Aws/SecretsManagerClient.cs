using Amazon.SimpleSystemsManagement;
using Amazon.SimpleSystemsManagement.Model;
using Microsoft.Extensions.Options;
using DeafSocial.Domain.Abstractions.Infrastructure;

namespace DeafSocial.Infrastructure.Aws;

public class SsmParameterClient : ISecretsManagerClient
{
    private readonly IAmazonSimpleSystemsManagement _ssm;
    private readonly Lazy<string> _cachedConnectionString;

    public SsmParameterClient(IAmazonSimpleSystemsManagement ssm, IOptions<AwsSettings> settings)
    {
        _ssm = ssm;
        _cachedConnectionString = new Lazy<string>(() =>
        {
            var response = _ssm.GetParameterAsync(new GetParameterRequest
            {
                Name = settings.Value.DbConnectionSsmParameterName,
                WithDecryption = true
            })
            .GetAwaiter()
            .GetResult();

            return response.Parameter.Value ?? throw new InvalidOperationException("Database connection string was not found in SSM.");
        });
    }

    public string GetDbConnectionString() => _cachedConnectionString.Value;
}