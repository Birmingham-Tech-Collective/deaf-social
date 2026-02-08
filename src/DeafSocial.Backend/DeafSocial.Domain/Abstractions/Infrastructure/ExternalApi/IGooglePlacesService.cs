namespace DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;

public interface IGooglePlacesService
{
    Task<IReadOnlyList<PlacePrediction>> Autocomplete(
        string input,
        string? sessionToken,
        CancellationToken cancellationToken);

    Task<PlaceDetails?> GetDetails(
        string placeId,
        string? sessionToken,
        CancellationToken cancellationToken);
}

public sealed record PlacePrediction(
    string PlaceId,
    string Description,
    string? MainText,
    string? SecondaryText);

public sealed record PlaceDetails(
    string PlaceId,
    string Name,
    string? FormattedAddress,
    double? Latitude,
    double? Longitude,
    string? Postcode);
