using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;

namespace DeafSocial.Infrastructure.Postgres;

public static class PostgresModule
{
    public static IServiceCollection AddPostgresModule(this IServiceCollection services,
        IConfiguration config)
    {
        services.AddDbContext<AppDbContext>((sp, options) =>
        {
            var cs = sp.GetRequiredService<ISecretsManagerClient>()
                .GetDbConnectionString();
            options
                .UseNpgsql(HardenForLambda(cs), opt =>
                {
                    opt.UseNetTopologySuite();
                    // Running on Lambda: containers freeze between invocations, so pooled
                    // connections routinely go stale and the first query on a thawed container
                    // fails with "Exception while reading from stream" / EndOfStreamException.
                    // Retry transient failures instead of surfacing them as 500s.
                    opt.EnableRetryOnFailure(
                        maxRetryCount: 3,
                        maxRetryDelay: TimeSpan.FromSeconds(3),
                        errorCodesToAdd: null);
                })
                .UseSnakeCaseNamingConvention()
                .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking);
        });

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IEventRepository, EventRepository>();
        services.AddScoped<IEventBookingRepository, EventBookingRepository>();
        services.AddScoped<IGuestBookingRepository, GuestBookingRepository>();
        services.AddScoped<IEventImageRepository, EventImageRepository>();
        return services;
    }

    /// <summary>
    /// Layers Lambda-friendly connection-pool settings onto the base connection string.
    /// A short idle lifetime means a connection left dangling across a freeze/thaw cycle is
    /// discarded (rather than handed out dead) the next time it is drawn from the pool, and
    /// keepalives prune connections the server has silently dropped. This is the first line of
    /// defence; <c>EnableRetryOnFailure</c> is the safety net for anything that still slips through.
    /// </summary>
    internal static string HardenForLambda(string connectionString)
    {
        var builder = new NpgsqlConnectionStringBuilder(connectionString)
        {
            // Discard pooled connections idle for more than a minute — bounds how long a
            // stale-across-freeze connection can survive in the pool.
            ConnectionIdleLifetime = 60,
            ConnectionPruningInterval = 10,
            // Detect connections the server has closed underneath us.
            KeepAlive = 30,
            // A Lambda container serves one request at a time; a large pool just accumulates
            // idle connections that RDS then has to reap.
            MaxPoolSize = 20,
        };
        return builder.ConnectionString;
    }
}
