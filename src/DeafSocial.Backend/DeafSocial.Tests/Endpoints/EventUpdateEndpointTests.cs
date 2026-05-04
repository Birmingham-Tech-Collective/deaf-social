using DeafSocial.Application.Events;
using DeafSocial.Api.Auth;
using Shouldly;
using System.Net;
using System.Net.Http.Json;

namespace DeafSocial.Tests.Endpoints;

[Collection(nameof(AppHostCollection))]
public class EventUpdateEndpointTests(AppHostFixture fixture)
{
    [Fact]
    public async Task GetUpdates_WhenNoUpdates_ReturnsEmptyList()
    {
        var (eventId, _) = await CreateEventAsync();

        var response = await fixture.ApiClient.GetAsync(
            $"/events/{eventId}/updates",
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await response.Content.ReadFromJsonAsync<GetEventUpdates.Response>(
            TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Updates.ShouldBeEmpty();
    }

    [Fact]
    public async Task GetUpdates_ForUnknownEvent_ReturnsNotFound()
    {
        var response = await fixture.ApiClient.GetAsync(
            $"/events/{Guid.NewGuid()}/updates",
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task PostUpdate_AsOrganiser_ReturnsCreatedAndIsRetrievable()
    {
        var (eventId, _) = await CreateEventAsync();
        const string message = "Venue has changed to the main hall.";

        var postResponse = await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/updates",
            new { message },
            TestContext.Current.CancellationToken);

        postResponse.StatusCode.ShouldBe(HttpStatusCode.Created);

        var getResponse = await fixture.ApiClient.GetAsync(
            $"/events/{eventId}/updates",
            TestContext.Current.CancellationToken);

        getResponse.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await getResponse.Content.ReadFromJsonAsync<GetEventUpdates.Response>(
            TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Updates.Count.ShouldBe(1);
        payload.Updates[0].Message.ShouldBe(message);
    }

    [Fact]
    public async Task PostUpdate_AsNonOrganiser_ReturnsForbidden()
    {
        var (eventId, _) = await CreateEventAsync();

        // Switch to a different user
        var otherUserSub = Guid.NewGuid();
        fixture.ApiClient.DefaultRequestHeaders.Remove(TestAuthHandler.SubHeader);
        fixture.ApiClient.DefaultRequestHeaders.Add(TestAuthHandler.SubHeader, otherUserSub.ToString());
        await fixture.ApiClient.GetAsync("/me", TestContext.Current.CancellationToken);

        var postResponse = await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/updates",
            new { message = "Sneaky update" },
            TestContext.Current.CancellationToken);

        postResponse.StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        // Restore original user
        fixture.ApiClient.DefaultRequestHeaders.Remove(TestAuthHandler.SubHeader);
        fixture.ApiClient.DefaultRequestHeaders.Add(TestAuthHandler.SubHeader, AppHostFixture.TestUserSub.ToString());
        await fixture.ApiClient.GetAsync("/me", TestContext.Current.CancellationToken);
    }

    [Fact]
    public async Task PostUpdate_WithEmptyMessage_ReturnsBadRequest()
    {
        var (eventId, _) = await CreateEventAsync();

        var postResponse = await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/updates",
            new { message = "   " },
            TestContext.Current.CancellationToken);

        postResponse.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task PostUpdate_MultipleUpdates_ReturnedNewestFirst()
    {
        var (eventId, _) = await CreateEventAsync();

        await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/updates",
            new { message = "First update" },
            TestContext.Current.CancellationToken);

        await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/updates",
            new { message = "Second update" },
            TestContext.Current.CancellationToken);

        var getResponse = await fixture.ApiClient.GetAsync(
            $"/events/{eventId}/updates",
            TestContext.Current.CancellationToken);

        var payload = await getResponse.Content.ReadFromJsonAsync<GetEventUpdates.Response>(
            TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Updates.Count.ShouldBe(2);
        // Newest first
        payload.Updates[0].Message.ShouldBe("Second update");
        payload.Updates[1].Message.ShouldBe("First update");
    }

    private async Task<(Guid EventId, string Title)> CreateEventAsync()
    {
        var title = $"Update Endpoint Event {Guid.NewGuid():N}";
        var request = new
        {
            title,
            description = "Event update test",
            startAtUtc = DateTimeOffset.UtcNow.AddDays(2),
            duration = "01:00:00",
            maxCapacity = 10,
            tags = new[] { "test" },
            accessibilityInformation = "None",
            timezone = "Europe/London",
            location = new
            {
                locationType = 0,
                locationName = "Test Venue",
                locationDescription = "Test location",
                placeId = "place-updates",
                onlineUrl = (string?)null,
                postcode = "SW1A 1AA",
                latitude = 51.501f,
                longitude = -0.141f
            }
        };

        var response = await fixture.ApiClient.PostAsJsonAsync("/events", request, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.Created);

        var searchResponse = await fixture.ApiClient.PostAsJsonAsync(
            "/events/search",
            new { searchText = title, page = 1, pageSize = 20 },
            TestContext.Current.CancellationToken);
        var searchPayload = await searchResponse.Content.ReadFromJsonAsync<SearchEvents.Response>(
            TestContext.Current.CancellationToken);

        var createdEvent = searchPayload!.Events.First(x => x.Title == title);
        return (createdEvent.Id, title);
    }
}
