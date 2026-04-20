namespace DeafSocial.Infrastructure.Aws;

public record AwsSettings
{
    public string DbConnectionSsmParameterName { get; init; } = default!;
};