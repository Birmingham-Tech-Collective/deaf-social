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
        // A transaction-scoped advisory lock serializes all concurrent finalize
        // requests for the same event. The lock is released automatically when the
        // transaction commits or rolls back, so isCover and sortOrder are always
        // computed against a stable, committed count.
        await using var tx = await dbContext.Database.BeginTransactionAsync();

        var lockKey = BitConverter.ToInt64(eventId.ToByteArray(), 0);
        await dbContext.Database.ExecuteSqlRawAsync(
            "SELECT pg_advisory_xact_lock({0})", lockKey);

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
        await dbContext.SaveChangesAsync();
        await tx.CommitAsync();
        return image;
    }
}
