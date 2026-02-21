namespace DeafSocial.Api.Auth;

public static class AuthModes
{
    public const string Cognito = "Cognito";
    public const string Test = "Test";
    public const string Dev = "Dev";

    public static bool IsTestMode(string? mode) =>
        string.Equals(mode, Test, StringComparison.OrdinalIgnoreCase) ||
        string.Equals(mode, Dev, StringComparison.OrdinalIgnoreCase);
}

public sealed class AuthOptions
{
    public string Mode { get; set; } = AuthModes.Cognito;
    public string Issuer { get; set; } = string.Empty;
    public TestAuthUserOptions TestUser { get; set; } = new();
}

public sealed class TestAuthUserOptions
{
    public string Sub { get; set; } = "11111111-1111-1111-1111-111111111111";
    public string Email { get; set; } = "test.user@example.com";
    public string Name { get; set; } = "Test User";
    public string DisplayName { get; set; } = "Test User";
}
