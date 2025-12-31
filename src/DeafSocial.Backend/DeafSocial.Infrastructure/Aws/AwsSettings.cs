namespace DeafSocial.Infrastructure.Aws;

public record AwsSettings
{
    public string DbSecretArn { get; init; } = default!;
};