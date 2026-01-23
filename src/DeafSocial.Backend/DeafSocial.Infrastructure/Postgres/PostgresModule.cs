using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure;

namespace DeafSocial.Infrastructure.Postgres;

public static class PostgresModule
{
    public static IServiceCollection AddPostgresModule(this IServiceCollection services, IConfiguration config)
    {
        services.AddDbContext<AppDbContext>((sp, options) =>
        {
            var cs = sp.GetRequiredService<ISecretsManagerClient>()
                .GetDbConnectionString();
            options
                .UseNpgsql(cs, opt =>
                {
                    opt.UseNetTopologySuite();
                })
                .UseSnakeCaseNamingConvention();
        });

        services.AddTransient<IUserRepository, UserRepository>();
        services.AddTransient<IEventRepository, EventRepository>();
        return services;
    }
}
