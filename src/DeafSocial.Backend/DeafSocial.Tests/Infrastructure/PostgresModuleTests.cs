using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Infrastructure.Postgres;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Moq;
using Npgsql;
using Shouldly;

namespace DeafSocial.Tests.Infrastructure;

// Regression coverage for DEA-33: chronic user-facing 500s were caused by EF Core surfacing
// transient Npgsql connection drops (stale pooled connections across Lambda freeze/thaw) with the
// default non-retrying execution strategy. These assert the DbContext is registered with retry
// resiliency and Lambda-friendly pool settings so a single dropped connection is retried, not 500'd.
public class PostgresModuleTests
{
    private static AppDbContext BuildContext(string connectionString = "Host=localhost;Database=test;Username=test;Password=test")
    {
        var secrets = new Mock<ISecretsManagerClient>();
        secrets.Setup(s => s.GetDbConnectionString()).Returns(connectionString);

        var services = new ServiceCollection();
        services.AddSingleton(secrets.Object);
        services.AddPostgresModule(new ConfigurationBuilder().Build());

        return services.BuildServiceProvider().GetRequiredService<AppDbContext>();
    }

    [Fact]
    public void AddPostgresModule_RegistersRetryingExecutionStrategy()
    {
        using var context = BuildContext();

        context.Database.CreateExecutionStrategy().RetriesOnFailure.ShouldBeTrue();
    }

    [Fact]
    public void AddPostgresModule_HardensConnectionPoolForLambda()
    {
        using var context = BuildContext();

        var cs = new NpgsqlConnectionStringBuilder(context.Database.GetConnectionString());

        cs.ConnectionIdleLifetime.ShouldBe(360);
        cs.KeepAlive.ShouldBe(30);
        cs.MaxPoolSize.ShouldBe(20);
    }
}
