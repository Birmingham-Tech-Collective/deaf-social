using DeafSocial.Domain.Models;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Domain;

public static class Module
{
    public static IServiceCollection AddDomain(this IServiceCollection services)
    {
        services.AddScoped<CurrentUser>();
        return services;
    }
}
