using DeafSocial.Application.Events;
using DeafSocial.Domain.Models;
using MediatR;

namespace DeafSocial.Api.Endpoints;

public static class EventEndpoints
{
    public static void MapEventEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/events")
            .WithTags("Events")
            .WithOpenApi();

        group.MapPost("/", async (
            CreateEvent.CreateEventRequest request,
            CurrentUser currentUser,
            ISender sender) =>
        {
            try
            {
                var result = await sender.Send(new CreateEvent.Command(request, currentUser));
                return Results.Created($"/events/{result.Id}", new { result.Id });
            }
            catch (UnauthorizedAccessException)
            {
                return Results.Unauthorized();
            }
        })
        .RequireAuthorization()
        .WithName("CreateEvent")
        .Produces(201)
        .Produces(401);

        group.MapPost("/search", async (
            SearchEvents.SearchEventsRequest request,
            ISender sender) =>
        {
            var result = await sender.Send(new SearchEvents.Command(request));
            return Results.Ok(result);
        })
        .WithName("SearchEvents")
        .Produces<SearchEvents.Response>();
    }
}
