using DeafSocial.Application.Events;
using DeafSocial.Domain.Models;
using Microsoft.AspNetCore.Mvc;

namespace DeafSocial.Api.Endpoints;

public static class EventImageEndpoints
{
    public static void MapEventImageEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/events/{eventId:guid}/images")
            .WithTags("Event Images");

        group.MapPost("/presign", PresignImage)
            .RequireAuthorization()
            .WithName("PresignEventImage")
            .Produces<PresignEventImage.Response>()
            .Produces(401)
            .Produces(403)
            .Produces(404);

        group.MapPost("/", FinalizeImage)
            .RequireAuthorization()
            .WithName("FinalizeEventImage")
            .Produces<FinalizeEventImage.Response>(201)
            .Produces(401)
            .Produces(403)
            .Produces(404)
            .Produces(409);
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> PresignImage(
        Guid eventId,
        [FromBody] PresignRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] PresignEventImage.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new PresignEventImage.Command(
            eventId,
            request.FileName,
            request.ContentType,
            request.FileSizeBytes,
            currentUser), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> FinalizeImage(
        Guid eventId,
        [FromBody] FinalizeRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] FinalizeEventImage.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new FinalizeEventImage.Command(eventId, request.IntentId, currentUser), cancellationToken);
        return result.ToHttpResult(r => $"/events/{r.EventId}/images/{r.Id}");
    }
}

public sealed record PresignRequest(string FileName, string ContentType, long FileSizeBytes);
public sealed record FinalizeRequest(Guid IntentId);
