using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventImageRepository
{
    Task<int> GetFinalizedImageCount(Guid eventId);
    Task<PendingImageUpload> CreatePendingUpload(Guid eventId, string objectKey, string publicUrl, string fileName, string contentType, long sizeBytes, DateTimeOffset expiresUtc);
    Task<PendingImageUpload?> GetPendingUpload(Guid intentId);
    Task<bool> IsAlreadyFinalized(string objectKey);
    /// <summary>
    /// Persists the image with correct cover status and sort order. A database-level
    /// advisory lock ensures concurrent finalize requests for the same event are
    /// serialized, so isCover and sortOrder are always computed against a stable count.
    /// </summary>
    Task<EventImage> CreateImageAtomic(Guid eventId, string objectKey, string url, string fileName, string contentType, long sizeBytes);
}
