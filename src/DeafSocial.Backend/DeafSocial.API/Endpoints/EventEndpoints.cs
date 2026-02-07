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

        group.MapPost("/search", SearchEvents)
        .WithName("SearchEvents")
        .Produces<SearchEvents.Response>();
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
}
