using DeafSocial.Application.Events;
using DeafSocial.Domain.Models;
using Microsoft.AspNetCore.Mvc;
using static DeafSocial.Application.Events.CreateEvent;
using static DeafSocial.Application.Events.UpdateEvent;

namespace DeafSocial.Api.Endpoints;

public static class EventEndpoints
{
    public static void MapEventEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/events")
            .WithTags("Events");

        group.MapPost("/", CreateEvent)
        .RequireAuthorization()
        .WithName("CreateEvent")
        .Produces<Guid>(201)
        .Produces(401);

        group.MapGet("/{eventId:guid}", GetEvent)
        .WithName("GetEvent")
        .Produces<GetEvent.Response>()
        .Produces(404);

        group.MapGet("/{eventId:guid}/attendees", GetEventAttendees)
        .RequireAuthorization()
        .WithName("GetEventAttendees")
        .Produces<GetEventAttendees.Response>()
        .Produces(401)
        .Produces(403)
        .Produces(404);

        group.MapPost("/search", SearchEvents)
        .WithName("SearchEvents")
        .Produces<SearchEvents.Response>();

        group.MapPut("/{eventId:guid}", UpdateEvent)
        .RequireAuthorization()
        .WithName("UpdateEvent")
        .Produces(200)
        .Produces(400)
        .Produces(401)
        .Produces(403)
        .Produces(404);

        group.MapPost("/{eventId:guid}/clone", CloneEvent)
        .RequireAuthorization()
        .WithName("CloneEvent")
        .Produces<Guid>(201)
        .Produces(401)
        .Produces(403)
        .Produces(404);

        group.MapPost("/{eventId:guid}/bookings", BookEvent)
        .RequireAuthorization()
        .WithName("BookEvent")
        .Produces<BookEvent.Response>(201)
        .Produces(401)
        .Produces(404)
        .Produces(409);

        group.MapPost("/{eventId:guid}/bookings/cancel", CancelEventBooking)
        .RequireAuthorization()
        .WithName("CancelEventBooking")
        .Produces(204)
        .Produces(401)
        .Produces(404);

        group.MapPost("/{eventId:guid}/bookings/guest", BookEventAsGuest)
        .WithName("BookEventAsGuest")
        .Produces<BookEventAsGuest.Response>(201)
        .Produces(400)
        .Produces(404);
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> CreateEvent(
        [FromBody] CreateEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] CreateEvent.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new CreateEvent.Command(request, currentUser), cancellationToken);
        return result.ToHttpResult(x => $"/events/{x}");
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> SearchEvents(
        [FromBody] SearchEvents.SearchEventsRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] SearchEvents.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new SearchEvents.Command(request, currentUser), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> UpdateEvent(
        Guid eventId,
        [FromBody] UpdateEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] UpdateEvent.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(
            new DeafSocial.Application.Events.UpdateEvent.Command(eventId, request, currentUser),
            cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> CloneEvent(
        Guid eventId,
        [FromBody] DeafSocial.Application.Events.CloneEvent.CloneEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] DeafSocial.Application.Events.CloneEvent.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(
            new DeafSocial.Application.Events.CloneEvent.Command(eventId, request, currentUser),
            cancellationToken);
        return result.ToHttpResult(x => $"/events/{x}");
    }

    private static async Task<IResult> GetEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] GetEvent.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new GetEvent.Query(eventId, currentUser), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> GetEventAttendees(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] GetEventAttendees.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new GetEventAttendees.Query(eventId, currentUser), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> BookEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] BookEvent.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new BookEvent.Command(eventId, currentUser), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> BookEventAsGuest(
        Guid eventId,
        [FromBody] BookEventAsGuestRequest request,
        [FromServices] BookEventAsGuest.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new BookEventAsGuest.Command(eventId, request.GuestName), cancellationToken);
        return result.ToHttpResult();
    }

    private static async Task<IResult> CancelEventBooking(
        Guid eventId,
        [FromBody] CancelEventBookingRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] CancelBooking.Handler handler,
        CancellationToken cancellationToken)
    {
        var result = await handler.Handle(new CancelBooking.Command(eventId, request.Reason, currentUser), cancellationToken);
        return result.ToHttpResult();
    }
}

public sealed record CancelEventBookingRequest(string? Reason);
public sealed record BookEventAsGuestRequest(string GuestName);
