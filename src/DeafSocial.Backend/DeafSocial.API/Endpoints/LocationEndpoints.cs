using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using Microsoft.AspNetCore.Mvc;

namespace DeafSocial.Api.Endpoints;

public static class LocationEndpoints
{
    public static void MapLocationEndpoints(this WebApplication app)
    {
        var group = app.MapGroup("/locations")
            .WithTags("Locations");

        group.MapGet("/autocomplete", Autocomplete)
            .WithName("LocationAutocomplete")
            .Produces<IReadOnlyList<PlacePrediction>>()
            .RequireRateLimiting("guest");

        group.MapGet("/details", Details)
            .WithName("LocationDetails")
            .Produces<PlaceDetails>()
            .Produces(404)
            .RequireRateLimiting("guest");
    }

    private static async Task<IResult> Autocomplete(
        [FromQuery] string? input,
        [FromQuery] string? sessionToken,
        [FromServices] IGooglePlacesService googlePlaces,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Results.BadRequest(new { error = "input is required" });
        }

        var results = await googlePlaces.Autocomplete(input, sessionToken, cancellationToken);
        return Results.Ok(results);
    }

    private static async Task<IResult> Details(
        [FromQuery] string? placeId,
        [FromQuery] string? sessionToken,
        [FromServices] IGooglePlacesService googlePlaces,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(placeId))
        {
            return Results.BadRequest(new { error = "placeId is required" });
        }

        var result = await googlePlaces.GetDetails(placeId, sessionToken, cancellationToken);
        return result is null ? Results.NotFound() : Results.Ok(result);
    }

}
