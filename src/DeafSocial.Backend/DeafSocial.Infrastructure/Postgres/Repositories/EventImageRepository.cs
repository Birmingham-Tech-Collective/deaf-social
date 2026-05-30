using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Npgsql;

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

    public async Task<EventImage> CreateImage(
        Guid eventId, string objectKey, string url,
        string fileName, string contentType, long sizeBytes, bool isCover, int sortOrder)
    {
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
            SortOrder = sortOrder,
            CreatedUtc = DateTimeOffset.UtcNow
        };

        await dbContext.EventImages.AddAsync(image);
        await dbContext.SaveChangesAsync();
        return image;
    }

    public async Task<EventImage> CreateImageAtomic(
        Guid eventId, string objectKey, string url,
        string fileName, string contentType, long sizeBytes)
    {
        // isCover and sortOrder are derived from the live count so they must be
        // recomputed inside each attempt — moving them to the caller would require
        // the caller to own the retry loop instead.
        // Guard against unbounded retries: 3 attempts is far more than needed in
        // practice (max 3 images per event, Lambda handles one request at a time).
        const int MaxRetries = 3;

        for (var attempt = 0; attempt < MaxRetries; attempt++)
        {
            var existingCount = await dbContext.EventImages.CountAsync(i => i.EventId == eventId);

            var image = new EventImage
            {
                Id = Guid.NewGuid(),
                EventId = eventId,
                ObjectKey = objectKey,
                Url = url,
                FileName = fileName,
                ContentType = contentType,
                SizeBytes = sizeBytes,
                IsCover = existingCount == 0,
                SortOrder = existingCount,
                CreatedUtc = DateTimeOffset.UtcNow
            };

            dbContext.EventImages.Add(image);

            try
            {
                await dbContext.SaveChangesAsync();
                return image;
            }
            catch (DbUpdateException ex)
                when (ex.InnerException is PostgresException pgEx
                      && pgEx.SqlState == "23505"
                      && pgEx.ConstraintName == "ix_event_images_one_cover_per_event")
            {
                dbContext.ChangeTracker.Clear();
            }
        }

        throw new InvalidOperationException(
            $"Failed to assign an image slot for event {eventId} after {MaxRetries} attempts.");
    }
}
