using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Refit;

namespace DeafSocial.Infrastructure.ExternalApi;

internal interface ICognitoClient
{
    [Get("/oauth2/userInfo")]
    Task<IApiResponse<CognitoUserInfoResponse>> GetUserInfo([Header("Authorization")] string authorization);
}

public static class Module
{
    public static IServiceCollection AddExternalApis(this IServiceCollection services, IConfiguration configuration)
    {
        var externalApi = configuration
            .GetSection(nameof(ExternalApi))
            .Get<ExternalApiOptions>() ?? throw new InvalidOperationException("Missing external api options");
        services
            .AddRefitClient<ICognitoClient>()
            .ConfigureHttpClient(x => x.BaseAddress = new Uri(externalApi.CognitoUser));

        services.AddSingleton<ICognitoService, CognitoService>();
        return services;
    }
}

public record ExternalApiOptions(
    string CognitoUser
);