using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using DeafSocial.Infrastructure.ExternalApi;
using DeafSocial.Infrastructure.ExternalApi.Cognito;
using Microsoft.Extensions.Options;
using System.Text.Json.Serialization;

namespace DeafSocial.Infrastructure.ExternalApi.GooglePlaces;

internal sealed class GooglePlacesService(
    IGooglePlacesClient googlePlacesClient,
    IOptions<ExternalApiOptions> options) : IGooglePlacesService
{
    private readonly string _apiKey = options.Value.GooglePlacesApiKey ?? string.Empty;

    public async Task<IReadOnlyList<PlacePrediction>> Autocomplete(
        string input,
        string? sessionToken,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
        {
            throw new ExternalApiException("Missing Google Places API key");
        }

        try
        {
            var response = await googlePlacesClient.Autocomplete(
                input,
                _apiKey,
                string.IsNullOrWhiteSpace(sessionToken) ? null : sessionToken,
                cancellationToken);

            if (response is null)
            {
                throw new ExternalApiException("Google Places autocomplete returned null response");
            }

            if (response.Status is not ("OK" or "ZERO_RESULTS"))
            {
                throw new ExternalApiException($"Google Places autocomplete error: {response.Status}");
            }

            return response.Predictions
                .Select(p => new PlacePrediction(
                    p.PlaceId ?? string.Empty,
                    p.Description ?? string.Empty,
                    p.StructuredFormatting?.MainText,
                    p.StructuredFormatting?.SecondaryText))
                .Where(p => !string.IsNullOrWhiteSpace(p.PlaceId))
                .ToArray();
        }
        catch (HttpRequestException ex)
        {
            throw new ExternalApiException($"Google Places API request failed: {ex.Message}", ex);
        }
    }

    public async Task<PlaceDetails?> GetDetails(
        string placeId,
        string? sessionToken,
        CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_apiKey))
        {
            throw new ExternalApiException("Missing Google Places API key");
        }

        var response = await googlePlacesClient.Details(
            placeId,
            "place_id,name,formatted_address,geometry,address_component",
            _apiKey,
            string.IsNullOrWhiteSpace(sessionToken) ? null : sessionToken,
            cancellationToken);

        if (response is null)
        {
            throw new ExternalApiException("Google Places details returned no payload");
        }

        if (response.Status is "NOT_FOUND" or "ZERO_RESULTS")
        {
            return null;
        }

        if (response.Status is not "OK")
        {
            throw new ExternalApiException($"Google Places details error: {response.Status}");
        }

        var result = response.Result;
        if (result is null)
        {
            return null;
        }

        var postcode = result.AddressComponents
            ?.FirstOrDefault(c => c.Types?.Contains("postal_code") == true)
            ?.LongName;

        return new PlaceDetails(
            result.PlaceId ?? placeId,
            result.Name ?? result.FormattedAddress ?? string.Empty,
            result.FormattedAddress,
            result.Geometry?.Location?.Lat,
            result.Geometry?.Location?.Lng,
            postcode);
    }

    internal sealed class AutocompleteResponse
    {
        [JsonPropertyName("status")]
        public string? Status { get; set; }

        [JsonPropertyName("predictions")]
        public List<Prediction> Predictions { get; set; } = new();
    }

    internal sealed class Prediction
    {
        [JsonPropertyName("place_id")]
        public string? PlaceId { get; set; }

        [JsonPropertyName("description")]
        public string? Description { get; set; }

        [JsonPropertyName("structured_formatting")]
        public StructuredFormatting? StructuredFormatting { get; set; }
    }

    internal sealed class StructuredFormatting
    {
        [JsonPropertyName("main_text")]
        public string? MainText { get; set; }

        [JsonPropertyName("secondary_text")]
        public string? SecondaryText { get; set; }
    }

    internal sealed class DetailsResponse
    {
        [JsonPropertyName("status")]
        public string? Status { get; set; }

        [JsonPropertyName("result")]
        public DetailsResult? Result { get; set; }
    }

    internal sealed class DetailsResult
    {
        [JsonPropertyName("place_id")]
        public string? PlaceId { get; set; }

        [JsonPropertyName("name")]
        public string? Name { get; set; }

        [JsonPropertyName("formatted_address")]
        public string? FormattedAddress { get; set; }

        [JsonPropertyName("geometry")]
        public Geometry? Geometry { get; set; }

        [JsonPropertyName("address_components")]
        public List<AddressComponent>? AddressComponents { get; set; }

    }

    internal sealed class Geometry
    {
        [JsonPropertyName("location")]
        public GeoPoint? Location { get; set; }
    }

    internal sealed class GeoPoint
    {
        [JsonPropertyName("lat")]
        public double? Lat { get; set; }

        [JsonPropertyName("lng")]
        public double? Lng { get; set; }
    }

    internal sealed class AddressComponent
    {
        [JsonPropertyName("long_name")]
        public string? LongName { get; set; }

        [JsonPropertyName("types")]
        public List<string>? Types { get; set; }
    }

}
