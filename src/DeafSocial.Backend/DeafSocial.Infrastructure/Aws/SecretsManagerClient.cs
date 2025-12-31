using Amazon.SecretsManager;
using Amazon.SecretsManager.Model;
using System.Text.Json;
using Microsoft.Extensions.Options;
using DeafSocial.Domain.Abstractions.Infrastructure;

namespace DeafSocial.Infrastructure.Aws;

public class SecretsManagerClient : ISecretsManagerClient
{

    private readonly IAmazonSecretsManager _secrets;
    private readonly Lazy<string> _cachedConnectionString;

    public SecretsManagerClient(IAmazonSecretsManager secrets, IOptions<AwsSettings> settings)
    {
        _secrets = secrets;
        _cachedConnectionString = new Lazy<string>(() =>
        {
            var response = _secrets.GetSecretValueAsync(new GetSecretValueRequest
            {
                SecretId = settings.Value.DbSecretArn,
            })
            .GetAwaiter()
            .GetResult();

            var doc = JsonDocument.Parse(response.SecretString);

            return doc.RootElement.GetProperty("connectionString").GetString() ?? throw new InvalidOperationException("Error");
        });

    }

    public string GetDbConnectionString() => _cachedConnectionString.Value;
}
 