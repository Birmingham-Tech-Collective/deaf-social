using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Infrastructure.Postgres.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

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
                .UseNpgsql(cs, opt =>
                {
                    opt.UseNetTopologySuite();
                })
                .UseSnakeCaseNamingConvention()
                .UseQueryTrackingBehavior(QueryTrackingBehavior.NoTracking);
        });

        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<IEventRepository, EventRepository>();
        services.AddScoped<IEventBookingRepository, EventBookingRepository>();
        services.AddScoped<IGuestBookingRepository, GuestBookingRepository>();
        services.AddScoped<IEventImageRepository, EventImageRepository>();
        services.AddScoped<IEventUpdateRepository, EventUpdateRepository>();
        return services;
    }
}
