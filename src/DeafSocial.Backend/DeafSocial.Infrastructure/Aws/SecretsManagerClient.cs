using Amazon.SimpleSystemsManagement;
using Amazon.SimpleSystemsManagement.Model;
using Microsoft.Extensions.Options;
using DeafSocial.Domain.Abstractions.Infrastructure;

namespace DeafSocial.Infrastructure.Aws;

public class SsmParameterClient : ISecretsManagerClient
{
    private readonly string _connectionString;

    public SsmParameterClient(IAmazonSimpleSystemsManagement ssm, IOptions<AwsSettings> settings)
    {
        var response = ssm.GetParameterAsync(new GetParameterRequest
        {
            Name = settings.Value.DbConnectionSsmParameterName,
            WithDecryption = true
        })
        .GetAwaiter()
        .GetResult();

        _connectionString = response.Parameter.Value
            ?? throw new InvalidOperationException("Database connection string was not found in SSM.");
    }

    public string GetDbConnectionString() => _connectionString;
}