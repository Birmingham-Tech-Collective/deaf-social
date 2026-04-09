using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Models;
using MediatR;

namespace DeafSocial.Application.Events;

public static class FinalizeEventImage
{
    public sealed record Command(
        Guid EventId,
        Guid IntentId,
        CurrentUser CurrentUser) : IRequest<Result<Response>>;

    public sealed record Response(
        Guid Id,
        Guid EventId,
        string Url,
        bool IsCover,
        int SortOrder);

    public sealed class Handler(
        IEventRepository eventRepository,
        IEventImageRepository imageRepository,
        IEventImageStorageService storageService) : IRequestHandler<Command, Result<Response>>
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

            var pending = await imageRepository.GetPendingUpload(command.IntentId);
            if (pending is null || pending.EventId != command.EventId)
                return Result.NotFound();

            if (await imageRepository.IsAlreadyFinalized(pending.ObjectKey))
                return Result.Conflict();

            var exists = await storageService.ObjectExists(pending.ObjectKey);
            if (!exists)
                return Result.Error("Image has not been uploaded yet.");

            var existingCount = await imageRepository.GetFinalizedImageCount(command.EventId);
            var isCover = existingCount == 0;
            var sortOrder = existingCount;

            var image = await imageRepository.CreateImage(
                command.EventId,
                pending.ObjectKey,
                pending.PublicUrl,
                pending.FileName,
                pending.ContentType,
                pending.SizeBytes,
                isCover,
                sortOrder);

            return Result.Created(new Response(image.Id, image.EventId, image.Url, image.IsCover, image.SortOrder));
        }
    }
}
