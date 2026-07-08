using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Models;
using DeafSocial.Application.Messaging;

namespace DeafSocial.Application.Events;

public static class PresignEventImage
{
    public sealed record Command(
        Guid EventId,
        string FileName,
        string ContentType,
        long FileSizeBytes,
        CurrentUser CurrentUser) : IRequest<Result<Response>>;

    public sealed record Response(
        Guid IntentId,
        string UploadUrl,
        string PublicUrl,
        int ExpiresInSeconds);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventImageRepository imageRepository,
        IEventImageStorageService storageService,
        MediaStorageLimits limits) : IRequestHandler<Command, Result<Response>>
    {
        public async Task<Result<Response>> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!command.CurrentUser.IsAuthenticated)
                return Result.Unauthorized();

            var evt = await eventRepository.GetById(command.EventId);
            if (evt is null)
                return Result.NotFound();

            if (evt.OrganiserUserId != command.CurrentUser.UserId)
                return Result.Forbidden();

            if (!limits.AllowedContentTypes.Contains(command.ContentType))
                return Result.Error($"Content type '{command.ContentType}' is not allowed.");

            if (command.FileSizeBytes > limits.MaxImageBytes)
                return Result.Error($"File size exceeds the maximum of {limits.MaxImageBytes / 1024 / 1024} MB.");

            var imageCount = await imageRepository.GetFinalizedImageCount(command.EventId);
            if (imageCount >= limits.MaxImagesPerEvent)
                return Result.Error($"Event already has the maximum of {limits.MaxImagesPerEvent} images.");

            var presigned = await storageService.CreatePresignedUpload(command.EventId, command.FileName, command.ContentType);

            var expiresUtc = DateTimeOffset.UtcNow.AddSeconds(presigned.ExpiresInSeconds);
            var pending = await imageRepository.CreatePendingUpload(
                command.EventId,
                presigned.ObjectKey,
                presigned.PublicUrl,
                command.FileName,
                command.ContentType,
                command.FileSizeBytes,
                expiresUtc);

            return Result.Success(new Response(
                pending.Id,
                presigned.UploadUrl,
                presigned.PublicUrl,
                presigned.ExpiresInSeconds));
        }
    }
}
