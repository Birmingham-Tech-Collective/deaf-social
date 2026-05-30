using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventImageRepository
{
    Task<int> GetFinalizedImageCount(Guid eventId);
    Task<PendingImageUpload> CreatePendingUpload(Guid eventId, string objectKey, string publicUrl, string fileName, string contentType, long sizeBytes, DateTimeOffset expiresUtc);
    Task<PendingImageUpload?> GetPendingUpload(Guid intentId);
    Task<bool> IsAlreadyFinalized(string objectKey);
    Task<EventImage> CreateImage(Guid eventId, string objectKey, string url, string fileName, string contentType, long sizeBytes, bool isCover, int sortOrder);

    /// <summary>
    /// Atomically claims the next available slot (cover status and sort order) and
    /// persists the image, retrying if a concurrent request wins the race for the
    /// cover slot (unique partial index ix_event_images_one_cover_per_event).
    /// </summary>
    Task<EventImage> CreateImageAtomic(Guid eventId, string objectKey, string url, string fileName, string contentType, long sizeBytes);
}
