using Refit;

namespace DeafSocial.Infrastructure.ExternalApi.GooglePlaces;

internal interface IGooglePlacesClient
{
    [Get("/autocomplete/json")]
    Task<GooglePlacesService.AutocompleteResponse?> Autocomplete(
        [AliasAs("input")] string input,
        [AliasAs("key")] string apiKey,
        [AliasAs("sessiontoken")] string? sessionToken,
        CancellationToken cancellationToken);

    [Get("/details/json")]
    Task<GooglePlacesService.DetailsResponse?> Details(
        [AliasAs("place_id")] string placeId,
        [AliasAs("fields")] string fields,
        [AliasAs("key")] string apiKey,
        [AliasAs("sessiontoken")] string? sessionToken,
        CancellationToken cancellationToken);
}
