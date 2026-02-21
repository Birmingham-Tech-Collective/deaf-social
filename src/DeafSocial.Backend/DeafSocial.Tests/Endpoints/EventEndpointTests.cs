using DeafSocial.Application.Events;
using Shouldly;
using System.Net;
using System.Net.Http.Json;

namespace DeafSocial.Tests.Endpoints;

[Collection(nameof(AppHostCollection))]
public class EventEndpointTests(AppHostFixture fixture)
{
    [Fact]
    public async Task Events_CreateAndGet_ReturnSuccessAndTitle()
    {
        var (eventId, title) = await CreateEventAsync();

        var getResponse = await fixture.ApiClient.GetAsync($"/events/{eventId}", TestContext.Current.CancellationToken);
        getResponse.StatusCode.ShouldBe(HttpStatusCode.OK);

        var payload = await getResponse.Content.ReadFromJsonAsync<GetEvent.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Event.Title.ShouldBe(title);
    }

    [Fact]
    public async Task Events_Search_ReturnsOk()
    {
        var response = await fixture.ApiClient.PostAsJsonAsync("/events/search", new { }, TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.OK);

        var payload = await response.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Events.ShouldNotBeNull();
    }

    [Fact]
    public async Task Events_AttendeesForOrganiser_ReturnsOk()
    {
        var (eventId, _) = await CreateEventAsync();

        var response = await fixture.ApiClient.GetAsync($"/events/{eventId}/attendees", TestContext.Current.CancellationToken);
        response.StatusCode.ShouldBe(HttpStatusCode.OK);

        var payload = await response.Content.ReadFromJsonAsync<GetEventAttendees.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Attendees.ShouldNotBeNull();
    }

    [Fact]
    public async Task Events_BookAndCancel_ReturnSuccess()
    {
        var (eventId, _) = await CreateEventAsync();

        var bookResponse = await fixture.ApiClient.PostAsync($"/events/{eventId}/bookings", content: null, TestContext.Current.CancellationToken);
        bookResponse.IsSuccessStatusCode.ShouldBeTrue();

        var bookPayload = await bookResponse.Content.ReadFromJsonAsync<BookEvent.Response>(TestContext.Current.CancellationToken);
        bookPayload.ShouldNotBeNull();
        bookPayload!.EventId.ShouldBe(eventId);

        var cancelResponse = await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/bookings/cancel",
            new { reason = "test cancellation" },
            TestContext.Current.CancellationToken);

        cancelResponse.IsSuccessStatusCode.ShouldBeTrue();
    }

    private async Task<(Guid EventId, string Title)> CreateEventAsync()
    {
        var title = $"Endpoint Event {Guid.NewGuid():N}";
        var request = new
        {
            title,
            description = "Endpoint test event",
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
                placeId = "place-1",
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
        searchResponse.StatusCode.ShouldBe(HttpStatusCode.OK);

        var searchPayload = await searchResponse.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        searchPayload.ShouldNotBeNull();

        var createdEvent = searchPayload!.Events.FirstOrDefault(x => x.Title == title);
        createdEvent.ShouldNotBeNull();

        return (createdEvent!.Id, title);
    }
}
