using Ardalis.Result;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Models;
using MediatR;
using Microsoft.AspNetCore.Mvc;
using System.Reflection;
using static DeafSocial.Application.Events.CreateEvent;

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
    }

    private static async Task<Result<Guid>> CreateEvent(
        [FromBody] CreateEventRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
     => await sender.Send(new CreateEvent.Command(request, currentUser));

    private static async Task<Result<SearchEvents.Response>> SearchEvents(
        [FromBody] SearchEvents.SearchEventsRequest request,
        [FromServices] ISender sender) 
    => await sender.Send(new SearchEvents.Command(request));

    private static async Task<Result<GetEvent.Response>> GetEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    => await sender.Send(new GetEvent.Query(eventId, currentUser));

    private static async Task<Result<GetEventAttendees.Response>> GetEventAttendees(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    => await sender.Send(new GetEventAttendees.Query(eventId, currentUser));

    private static async Task<Result<BookEvent.Response>> BookEvent(
        Guid eventId,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    => await sender.Send(new BookEvent.Command(eventId, currentUser));

    private static async Task<Result> CancelEventBooking(
        Guid eventId,
        [FromBody] CancelEventBookingRequest request,
        [FromServices] CurrentUser currentUser,
        [FromServices] ISender sender)
    => await sender.Send(new CancelBooking.Command(eventId, request.Reason, currentUser));
}

public sealed record CancelEventBookingRequest(string? Reason);
