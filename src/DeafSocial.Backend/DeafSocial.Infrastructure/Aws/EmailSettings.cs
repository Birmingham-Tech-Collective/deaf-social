namespace DeafSocial.Infrastructure.Aws;

public sealed record EmailSettings
{
    public string FromAddress { get; init; } = "";
    public string AppBaseUrl { get; init; } = "";
    public string UnsubscribeSecret { get; init; } = "";
}
