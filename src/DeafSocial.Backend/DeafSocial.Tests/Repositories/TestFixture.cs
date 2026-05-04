using DeafSocial.Infrastructure.Development;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Tests.Repositories;

public sealed class TestFixture : IAsyncLifetime
{
    public IServiceProvider ServiceProvider = null!;
    private PostgresDbContainer _postgresDbFixture = null!;

    public async ValueTask InitializeAsync()
    {
        _postgresDbFixture = new PostgresDbContainer();
        await _postgresDbFixture.Start();

        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:Postgres"] = _postgresDbFixture.ConnectionString
            })
            .Build();

        IServiceCollection serviceCollection = new ServiceCollection()
            .AddSingleton<IConfiguration>(config)
            .AddDevelopmentModule(config)
            .AddPostgresModule(config);

        ServiceProvider = serviceCollection.BuildServiceProvider();

        await ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    }

    public IServiceScope CreateScope()
    {
        return ServiceProvider.CreateScope();
    }

    public async ValueTask DisposeAsync()
    {
        await _postgresDbFixture.DisposeAsync();
    }
}

[CollectionDefinition(nameof(RepositoryTestCollection))]
public sealed class RepositoryTestCollection : ICollectionFixture<TestFixture>;
