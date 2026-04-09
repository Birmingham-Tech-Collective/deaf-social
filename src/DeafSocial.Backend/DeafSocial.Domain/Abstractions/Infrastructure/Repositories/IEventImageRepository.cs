using DeafSocial.Domain.Entities;

namespace DeafSocial.Domain.Abstractions.Infrastructure.Repositories;

public interface IEventImageRepository
{
    Task<int> GetFinalizedImageCount(Guid eventId);
    Task<PendingImageUpload> CreatePendingUpload(Guid eventId, string objectKey, string publicUrl, string fileName, string contentType, long sizeBytes, DateTimeOffset expiresUtc);
    Task<PendingImageUpload?> GetPendingUpload(Guid intentId);
    Task<bool> IsAlreadyFinalized(string objectKey);
    Task<EventImage> CreateImage(Guid eventId, string objectKey, string url, string fileName, string contentType, long sizeBytes, bool isCover, int sortOrder);
}
