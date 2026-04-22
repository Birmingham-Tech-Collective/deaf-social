using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using DeafSocial.Infrastructure.ExternalApi.Cognito;
using DeafSocial.Infrastructure.ExternalApi.GooglePlaces;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Refit;

namespace DeafSocial.Infrastructure.ExternalApi;

public static class Module
{
    public static IServiceCollection AddExternalApis(this IServiceCollection services, IConfiguration configuration)
    {
        var section = configuration.GetSection(nameof(ExternalApi));
        services.Configure<ExternalApiOptions>(section);

        var externalApi = section.Get<ExternalApiOptions>()
            ?? throw new InvalidOperationException("Missing external api options");
        services
            .AddRefitClient<ICognitoClient>()
            .ConfigureHttpClient(x => x.BaseAddress = new Uri(externalApi.CognitoUser));

        services.AddScoped<ICognitoService, CognitoService>();

        var googlePlacesBaseUrl = string.IsNullOrWhiteSpace(externalApi.GooglePlacesBaseUrl)
            ? "https://maps.googleapis.com/maps/api/place"
            : externalApi.GooglePlacesBaseUrl.TrimEnd('/');

        services
            .AddRefitClient<IGooglePlacesClient>()
            .ConfigureHttpClient(x => x.BaseAddress = new Uri(googlePlacesBaseUrl));
        services.AddScoped<IGooglePlacesService, GooglePlacesService>();
        return services;
    }
}
