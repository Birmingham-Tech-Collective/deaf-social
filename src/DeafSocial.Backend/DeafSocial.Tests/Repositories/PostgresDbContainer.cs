
using DotNet.Testcontainers.Builders;
using Testcontainers.PostgreSql;

namespace DeafSocial.Tests.Repositories;

public sealed class PostgresDbContainer : IAsyncDisposable
{
    private readonly PostgreSqlContainer _container;

    public string ConnectionString => _container.GetConnectionString();

    public PostgresDbContainer()
    {
        _container = new PostgreSqlBuilder("postgis/postgis:17-3.4")
            .WithDatabase("app")
            .WithUsername("postgres")
            .WithPassword("postgres")
            .WithPortBinding(5432, assignRandomHostPort: true)
            .WithWaitStrategy(Wait.ForUnixContainer().UntilInternalTcpPortIsAvailable(5432))
            .Build();
    }    
    public async Task Start()
    {
        await _container.StartAsync();
    }

    public async ValueTask DisposeAsync()
    {
        await _container.DisposeAsync();
    }
}
