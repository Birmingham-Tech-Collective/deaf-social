using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventImageRepository
{
    Task<int> GetFinalizedImageCount(Guid eventId);
    Task<PendingImageUpload> CreatePendingUpload(Guid eventId, string objectKey, string publicUrl, string fileName, string contentType, long sizeBytes, DateTimeOffset expiresUtc);
    Task<PendingImageUpload?> GetPendingUpload(Guid intentId);
    Task<bool> IsAlreadyFinalized(string objectKey);
    /// <summary>
    /// Persists the image. The first image for an event is marked as cover; if a
    /// concurrent request already claimed the cover slot, this image is saved as
    /// non-cover instead.
    /// </summary>
    Task<EventImage> CreateImageAtomic(Guid eventId, string objectKey, string url, string fileName, string contentType, long sizeBytes);
}
