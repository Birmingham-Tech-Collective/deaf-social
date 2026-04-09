namespace DeafSocial.Infrastructure.MediaStorage;

public sealed class MediaStorageSettings
{
    public string BucketName { get; set; } = "";
    public string PublicBaseUrl { get; set; } = "";
    public long MaxImageBytes { get; set; } = 10 * 1024 * 1024; // 10 MB
    public int MaxImagesPerEvent { get; set; } = 3;
    public string[] AllowedContentTypes { get; set; } = ["image/jpeg", "image/png", "image/webp"];
    public int PresignExpirySeconds { get; set; } = 600;

    /// <summary>
    /// Optional. When set, overrides the S3 service URL (used for MinIO in local dev / tests).
    /// Forces path-style addressing.
    /// </summary>
    public string? ServiceUrl { get; set; }

    /// <summary>
    /// Optional explicit AWS/MinIO access key. When set alongside SecretKey, bypasses the default credential chain.
    /// </summary>
    public string? AccessKey { get; set; }

    /// <summary>
    /// Optional explicit AWS/MinIO secret key.
    /// </summary>
    public string? SecretKey { get; set; }
}
