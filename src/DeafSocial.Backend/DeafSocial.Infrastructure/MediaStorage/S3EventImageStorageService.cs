using Amazon.S3;
using Amazon.S3.Model;
using DeafSocial.Domain.Abstractions.Infrastructure;
using Microsoft.Extensions.Options;

namespace DeafSocial.Infrastructure.MediaStorage;

internal sealed class S3EventImageStorageService(IAmazonS3 s3, IOptions<MediaStorageSettings> options)
    : IEventImageStorageService
{
    private readonly MediaStorageSettings _settings = options.Value;

    public async Task<PresignedUpload> CreatePresignedUpload(Guid eventId, string fileName, string contentType)
    {
        var sanitizedFileName = SanitizeFileName(fileName);
        var objectKey = $"events/{eventId}/{Guid.NewGuid():N}-{sanitizedFileName}";

        // Use HTTP when a custom ServiceUrl is configured (e.g. MinIO in local dev).
        // The SDK defaults to HTTPS for presigned URLs, which would break plain-HTTP MinIO.
        var protocol = !string.IsNullOrEmpty(_settings.ServiceUrl)
            && _settings.ServiceUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
            ? Amazon.S3.Protocol.HTTP
            : Amazon.S3.Protocol.HTTPS;

        var request = new GetPreSignedUrlRequest
        {
            BucketName = _settings.BucketName,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            ContentType = contentType,
            Expires = DateTime.UtcNow.AddSeconds(_settings.PresignExpirySeconds),
            Protocol = protocol,
        };

        var uploadUrl = await s3.GetPreSignedURLAsync(request);
        var publicUrl = $"{_settings.PublicBaseUrl.TrimEnd('/')}/{objectKey}";

        return new PresignedUpload(objectKey, uploadUrl, publicUrl, _settings.PresignExpirySeconds);
    }

    public async Task<bool> ObjectExists(string objectKey)
    {
        try
        {
            await s3.GetObjectMetadataAsync(_settings.BucketName, objectKey);
            return true;
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == System.Net.HttpStatusCode.NotFound)
        {
            return false;
        }
    }

    public async Task EnsureBucketExistsAsync()
    {
        try
        {
            await s3.PutBucketAsync(new PutBucketRequest
            {
                BucketName = _settings.BucketName,
                UseClientRegion = true
            });
        }
        catch (AmazonS3Exception ex) when (
            ex.ErrorCode is "BucketAlreadyOwnedByYou" or "BucketAlreadyExists")
        {
            // Bucket already exists — nothing to do
        }

        // Set public-read policy so uploaded event images are directly accessible by URL.
        var policy = $$"""
            {
              "Version": "2012-10-17",
              "Statement": [{
                "Effect": "Allow",
                "Principal": "*",
                "Action": ["s3:GetObject"],
                "Resource": ["arn:aws:s3:::{{_settings.BucketName}}/*"]
              }]
            }
            """;

        await s3.PutBucketPolicyAsync(new PutBucketPolicyRequest
        {
            BucketName = _settings.BucketName,
            Policy = policy
        });
    }

    private static string SanitizeFileName(string fileName)
    {
        var name = Path.GetFileNameWithoutExtension(fileName);
        var ext = Path.GetExtension(fileName);
        var safe = new string(name.Select(c => char.IsLetterOrDigit(c) || c == '-' ? c : '-').ToArray());
        return $"{safe}{ext}".ToLowerInvariant();
    }
}
