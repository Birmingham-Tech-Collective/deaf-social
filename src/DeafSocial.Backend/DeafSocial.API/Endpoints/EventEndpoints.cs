using DeafSocial.Application.Events;
using DeafSocial.Domain.Models;
using MediatR;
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

        group.MapGet("/{eventId:guid}/updates", GetEventUpdates)
        .WithName("GetEventUpdates")
        .Produces<GetEventUpdates.Response>()
        .Produces(404);

        group.MapPost("/{eventId:guid}/updates", PostEventUpdate)
        .RequireAuthorization()
        .WithName("PostEventUpdate")
        .Produces<Guid>(201)
        .Produces(401)
        .Produces(403)
        .Produces(404);
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> CreateEvent(
        [FromBody] CreateEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new CreateEvent.Command(request, currentUser));
        return result.ToHttpResult(x => $"/events/{x}");
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> SearchEvents(
        [FromBody] SearchEvents.SearchEventsRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender) 
    {
        var result = await sender.Send(new SearchEvents.Command(request, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<IResult> UpdateEvent(
        Guid eventId,
        [FromBody] UpdateEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new DeafSocial.Application.Events.UpdateEvent.Command(eventId, request, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<Microsoft.AspNetCore.Http.IResult> CloneEvent(
        Guid eventId,
        [FromBody] DeafSocial.Application.Events.CloneEvent.CloneEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new DeafSocial.Application.Events.CloneEvent.Command(eventId, request, currentUser));
        return result.ToHttpResult(x => $"/events/{x}");
    }

    private static async Task<IResult> GetEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new GetEvent.Query(eventId, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<IResult> GetEventAttendees(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new GetEventAttendees.Query(eventId, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<IResult> BookEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new BookEvent.Command(eventId, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<IResult> BookEventAsGuest(
        Guid eventId,
        [FromBody] BookEventAsGuestRequest request,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new BookEventAsGuest.Command(eventId, request.GuestName));
        return result.ToHttpResult();
    }

    private static async Task<IResult> CancelEventBooking(
        Guid eventId,
        [FromBody] CancelEventBookingRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new CancelBooking.Command(eventId, request.Reason, currentUser));
        return result.ToHttpResult();
    }

    private static async Task<IResult> GetEventUpdates(
        Guid eventId,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new GetEventUpdates.Query(eventId));
        return result.ToHttpResult();
    }

    private static async Task<IResult> PostEventUpdate(
        Guid eventId,
        [FromBody] PostEventUpdateRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    {
        var result = await sender.Send(new PostEventUpdate.Command(eventId, request.Message, currentUser));
        return result.ToHttpResult(id => $"/events/{eventId}/updates/{id}");
    }
}

public sealed record CancelEventBookingRequest(string? Reason);
public sealed record BookEventAsGuestRequest(string GuestName);
public sealed record PostEventUpdateRequest(string Message);
