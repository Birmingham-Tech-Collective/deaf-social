namespace DeafSocial.Infrastructure.ExternalApi.Cognito;

public sealed class ExternalApiOptions
{
    public string CognitoUser { get; set; } = "";
    public string? GooglePlacesBaseUrl { get; set; }
    public string? GooglePlacesApiKey { get; set; }
}
