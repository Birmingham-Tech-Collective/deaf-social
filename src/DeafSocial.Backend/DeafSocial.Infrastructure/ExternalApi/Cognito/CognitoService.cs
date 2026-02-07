using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;

namespace DeafSocial.Infrastructure.ExternalApi.Cognito;

internal class CognitoService(ICognitoClient cognitoClient) : ICognitoService
{
    public async Task<CognitoUserInfoResponse> GetUserInfo(string accessToken)
    {
        var response = await cognitoClient.GetUserInfo($"Bearer {accessToken}");

        if (response.IsSuccessStatusCode && response.Content is not null)
        {
            return response.Content;
        }

        throw new ExternalApiException("Failed to call cognito", response.Error);
    }
}