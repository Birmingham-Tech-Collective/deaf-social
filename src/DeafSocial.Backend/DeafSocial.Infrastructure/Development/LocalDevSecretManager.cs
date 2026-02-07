using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Configuration;

namespace DeafSocial.Infrastructure.Development;

internal class LocalDevSecretManager : ISecretsManagerClient
{
    private readonly string _postgresConnectionString;
    public LocalDevSecretManager(IConfiguration options)
    {
        _postgresConnectionString = options.GetConnectionString("Postgres") 
            ?? throw new InvalidOperationException("Postgres connection string not found");
    }

    public string GetDbConnectionString()
    {
        return _postgresConnectionString;
    }
}