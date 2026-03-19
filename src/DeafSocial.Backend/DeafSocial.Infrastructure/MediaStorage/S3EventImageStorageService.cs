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

        var request = new GetPreSignedUrlRequest
        {
            BucketName = _settings.BucketName,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            ContentType = contentType,
            Expires = DateTime.UtcNow.AddSeconds(_settings.PresignExpirySeconds)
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
    }

    private static string SanitizeFileName(string fileName)
    {
        var name = Path.GetFileNameWithoutExtension(fileName);
        var ext = Path.GetExtension(fileName);
        var safe = new string(name.Select(c => char.IsLetterOrDigit(c) || c == '-' ? c : '-').ToArray());
        return $"{safe}{ext}".ToLowerInvariant();
    }
}
