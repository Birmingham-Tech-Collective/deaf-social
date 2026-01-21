namespace DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;

public interface ICognitoService
{
    Task<CognitoUserInfoResponse> GetUserInfo(string accessToken);
}

public sealed class CognitoUserInfoResponse
{
    public string? Sub { get; set; }
    public string? Email { get; set; }
    public bool? EmailVerified { get; set; }
    public string? Name { get; set; }
    public string? GivenName { get; set; }
    public string? FamilyName { get; set; }
    public string? PreferredUsername { get; set; }
}