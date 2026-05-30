using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace DeafSocial.Infrastructure.Postgres.Repositories;

internal class EventImageRepository(AppDbContext dbContext) : IEventImageRepository
{
    public async Task<int> GetFinalizedImageCount(Guid eventId)
    {
        return await dbContext.EventImages.CountAsync(i => i.EventId == eventId);
    }

    public async Task<PendingImageUpload> CreatePendingUpload(
        Guid eventId, string objectKey, string publicUrl,
        string fileName, string contentType, long sizeBytes, DateTimeOffset expiresUtc)
    {
        var pending = new PendingImageUpload
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            ObjectKey = objectKey,
            PublicUrl = publicUrl,
            FileName = fileName,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            CreatedUtc = DateTimeOffset.UtcNow,
            ExpiresUtc = expiresUtc
        };

        await dbContext.PendingImageUploads.AddAsync(pending);
        await dbContext.SaveChangesAsync();
        return pending;
    }

    public async Task<PendingImageUpload?> GetPendingUpload(Guid intentId)
    {
        return await dbContext.PendingImageUploads.FirstOrDefaultAsync(p => p.Id == intentId);
    }

    public async Task<bool> IsAlreadyFinalized(string objectKey)
    {
        return await dbContext.EventImages.AnyAsync(i => i.ObjectKey == objectKey);
    }

    public async Task<EventImage> CreateImageAtomic(
        Guid eventId, string objectKey, string url,
        string fileName, string contentType, long sizeBytes)
    {
        var existingCount = await dbContext.EventImages.CountAsync(i => i.EventId == eventId);
        var isCover = existingCount == 0;

        var image = new EventImage
        {
            Id = Guid.NewGuid(),
            EventId = eventId,
            ObjectKey = objectKey,
            Url = url,
            FileName = fileName,
            ContentType = contentType,
            SizeBytes = sizeBytes,
            IsCover = isCover,
            SortOrder = existingCount,
            CreatedUtc = DateTimeOffset.UtcNow
        };

        dbContext.EventImages.Add(image);

        try
        {
            await dbContext.SaveChangesAsync();
            return image;
        }
        catch (DbUpdateException) when (isCover)
        {
            // A concurrent finalize request claimed the cover slot first.
            // Persist this image as a non-cover instead.
            dbContext.ChangeTracker.Clear();

            var nonCover = new EventImage
            {
                Id = Guid.NewGuid(),
                EventId = eventId,
                ObjectKey = objectKey,
                Url = url,
                FileName = fileName,
                ContentType = contentType,
                SizeBytes = sizeBytes,
                IsCover = false,
                SortOrder = existingCount,
                CreatedUtc = DateTimeOffset.UtcNow
            };

            dbContext.EventImages.Add(nonCover);
            await dbContext.SaveChangesAsync();
            return nonCover;
        }
    }
}
