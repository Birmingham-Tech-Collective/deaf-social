using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using Refit;

namespace DeafSocial.Infrastructure.ExternalApi.Cognito;

internal interface ICognitoClient
{
    [Get("/oauth2/userInfo")]
    Task<IApiResponse<CognitoUserInfoResponse>> GetUserInfo([Header("Authorization")] string authorization);
}
