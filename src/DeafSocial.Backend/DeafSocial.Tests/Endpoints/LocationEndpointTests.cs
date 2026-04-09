using DeafSocial.Domain.Abstractions.Infrastructure.ExternalApi;
using Shouldly;
using System.Net;
using System.Net.Http.Json;

namespace DeafSocial.Tests.Endpoints;

[Collection(nameof(AppHostCollection))]
public class LocationEndpointTests(AppHostFixture fixture)
{
    [Fact]
    public async Task LocationAutocomplete_WithoutInput_ReturnsBadRequest()
    {
        var response = await fixture.ApiClient.GetAsync("/locations/autocomplete", TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task LocationAutocomplete_WithValidRequest_ReturnsExpectedResponse()
    {
        var response = await fixture.ApiClient
            .GetFromJsonAsync<List<PlacePrediction>>(
                "/locations/autocomplete?input=a", 
                TestContext.Current.CancellationToken
            );

        response.Where(x => x.PlaceId == "mock-place-soho").ShouldHaveSingleItem();
    }

    [Fact]
    public async Task LocationDetails_WithoutPlaceId_ReturnsBadRequest()
    {
        var response = await fixture.ApiClient.GetAsync("/locations/details", TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task LocationDetails_WithValidRequest_ReturnsExpectedResponse()
    {
        var response = await fixture.ApiClient
            .GetFromJsonAsync<PlaceDetails>("/locations/details?placeId=mock-place-soho", TestContext.Current.CancellationToken);
        response.Name.ShouldBe("Soho");
    }
}
