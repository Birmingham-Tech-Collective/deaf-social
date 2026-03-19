namespace DeafSocial.Domain.Abstractions.Infrastructure;

public sealed record PresignedUpload(
    string ObjectKey,
    string UploadUrl,
    string PublicUrl,
    int ExpiresInSeconds);

public interface IEventImageStorageService
{
    Task<PresignedUpload> CreatePresignedUpload(Guid eventId, string fileName, string contentType);
    Task<bool> ObjectExists(string objectKey);
    Task EnsureBucketExistsAsync();
}
