using DeafSocial.Application.Events;
using DeafSocial.Api.Auth;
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

    [Fact]
    public async Task Events_CloneForOrganiser_ReturnsCreated()
    {
        var (eventId, title) = await CreateEventAsync();
        var cloneStart = DateTimeOffset.UtcNow.AddDays(10);

        var response = await fixture.ApiClient.PostAsJsonAsync(
            $"/events/{eventId}/clone",
            new
            {
                startAtUtc = cloneStart,
                title = $"{title} Clone"
            },
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.Created);

        var searchResponse = await fixture.ApiClient.PostAsJsonAsync(
            "/events/search",
            new { searchText = $"{title} Clone", page = 1, pageSize = 20, onlyMyEvents = true },
            TestContext.Current.CancellationToken);

        searchResponse.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await searchResponse.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Events.ShouldContain(x => x.Title == $"{title} Clone");
    }

    [Fact]
    public async Task Events_SearchOnlyMyEvents_ReturnsOnlyCurrentUsersEvents()
    {
        await UseTestUserAsync(AppHostFixture.TestUserSub);
        var (_, ownTitle) = await CreateEventAsync();

        var otherUserSub = Guid.NewGuid();
        await UseTestUserAsync(otherUserSub);
        var (_, otherTitle) = await CreateEventAsync();

        await UseTestUserAsync(AppHostFixture.TestUserSub);

        var response = await fixture.ApiClient.PostAsJsonAsync(
            "/events/search",
            new { onlyMyEvents = true, page = 1, pageSize = 20 },
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await response.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Events.Select(x => x.Title).ShouldContain(ownTitle);
        payload.Events.Select(x => x.Title).ShouldNotContain(otherTitle);
    }

    [Fact]
    public async Task Events_SearchOnlyMyEvents_IncludesRsvpdEvents()
    {
        // An event organised by another user but RSVPd to by the current user
        // must appear under onlyMyEvents. This covers the ForUserId filter path
        // which was introduced when the filter was changed from OrganiserUserId.
        var otherUserSub = Guid.NewGuid();
        await UseTestUserAsync(otherUserSub);
        var (eventId, rsvpdTitle) = await CreateEventAsync();

        await UseTestUserAsync(AppHostFixture.TestUserSub);
        var bookResponse = await fixture.ApiClient.PostAsync(
            $"/events/{eventId}/bookings", content: null, TestContext.Current.CancellationToken);
        bookResponse.IsSuccessStatusCode.ShouldBeTrue();

        var response = await fixture.ApiClient.PostAsJsonAsync(
            "/events/search",
            new { onlyMyEvents = true, page = 1, pageSize = 20 },
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await response.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();
        payload!.Events.Select(x => x.Title).ShouldContain(rsvpdTitle);
    }

    [Fact]
    public async Task Events_SearchSortDescending_ReturnsMostRecentFirst()
    {
        // sortDescending=true is used by the My Events page to show past events newest-first.
        // Use a fresh user so only the two events created here appear in the scoped search.
        var sortTestUserSub = Guid.NewGuid();
        await UseTestUserAsync(sortTestUserSub);

        var earlierTitle = $"Earlier {Guid.NewGuid():N}";
        var laterTitle   = $"Later {Guid.NewGuid():N}";

        await CreateEventWithStartAsync(earlierTitle, DateTimeOffset.UtcNow.AddDays(3));
        await CreateEventWithStartAsync(laterTitle,   DateTimeOffset.UtcNow.AddDays(7));

        var response = await fixture.ApiClient.PostAsJsonAsync(
            "/events/search",
            new { onlyMyEvents = true, sortDescending = true, page = 1, pageSize = 20 },
            TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.OK);
        var payload = await response.Content.ReadFromJsonAsync<SearchEvents.Response>(TestContext.Current.CancellationToken);
        payload.ShouldNotBeNull();

        var titles = payload!.Events.Select(x => x.Title).ToList();
        var earlierIndex = titles.IndexOf(earlierTitle);
        var laterIndex   = titles.IndexOf(laterTitle);
        earlierIndex.ShouldNotBe(-1);
        laterIndex.ShouldNotBe(-1);
        laterIndex.ShouldBeLessThan(earlierIndex);

        await UseTestUserAsync(AppHostFixture.TestUserSub);
    }

    [Fact]
    public async Task Events_UpdateAsOrganiser_ReturnsOkAndPersistsChanges()
    {
        var (eventId, _) = await CreateEventAsync();
        var updatedTitle = $"Updated {Guid.NewGuid():N}";

        var updateRequest = new
        {
            title = updatedTitle,
            description = "Updated description",
            startAtUtc = DateTimeOffset.UtcNow.AddDays(5),
            duration = "02:00:00",
            maxCapacity = 30,
            tags = new[] { "updated" },
            accessibilityInformation = "BSL available",
            timezone = "Europe/London",
            location = new
            {
                locationType = 0,
                locationName = "Updated Venue",
                locationDescription = (string?)null,
                placeId = (string?)null,
                onlineUrl = (string?)null,
                postcode = "EC1A 1BB",
                latitude = 51.5,
                longitude = -0.1
            }
        };

        var updateResponse = await fixture.ApiClient.PutAsJsonAsync(
            $"/events/{eventId}", updateRequest, TestContext.Current.CancellationToken);

        updateResponse.StatusCode.ShouldBe(HttpStatusCode.OK);

        var getResponse = await fixture.ApiClient.GetAsync($"/events/{eventId}", TestContext.Current.CancellationToken);
        var payload = await getResponse.Content.ReadFromJsonAsync<GetEvent.Response>(TestContext.Current.CancellationToken);
        payload!.Event.Title.ShouldBe(updatedTitle);
    }

    [Fact]
    public async Task Events_UpdateAsNonOrganiser_ReturnsForbidden()
    {
        var (eventId, _) = await CreateEventAsync();

        await UseTestUserAsync(Guid.NewGuid());

        var updateRequest = new
        {
            title = "Hijacked title",
            description = (string?)null,
            startAtUtc = DateTimeOffset.UtcNow.AddDays(5),
            duration = "01:00:00",
            maxCapacity = (int?)null,
            tags = (string[]?)null,
            accessibilityInformation = "",
            timezone = "Europe/London",
            location = new
            {
                locationType = 0,
                locationName = "Test",
                locationDescription = (string?)null,
                placeId = (string?)null,
                onlineUrl = (string?)null,
                postcode = (string?)null,
                latitude = (double?)null,
                longitude = (double?)null
            }
        };

        var response = await fixture.ApiClient.PutAsJsonAsync(
            $"/events/{eventId}", updateRequest, TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);

        await UseTestUserAsync(AppHostFixture.TestUserSub);
    }

    [Fact]
    public async Task Events_UpdateNonExistentEvent_ReturnsNotFound()
    {
        var nonExistentId = Guid.NewGuid();

        var updateRequest = new
        {
            title = "Ghost Event",
            description = (string?)null,
            startAtUtc = DateTimeOffset.UtcNow.AddDays(5),
            duration = "01:00:00",
            maxCapacity = (int?)null,
            tags = (string[]?)null,
            accessibilityInformation = "",
            timezone = "Europe/London",
            location = new
            {
                locationType = 0,
                locationName = "Nowhere",
                locationDescription = (string?)null,
                placeId = (string?)null,
                onlineUrl = (string?)null,
                postcode = (string?)null,
                latitude = (double?)null,
                longitude = (double?)null
            }
        };

        var response = await fixture.ApiClient.PutAsJsonAsync(
            $"/events/{nonExistentId}", updateRequest, TestContext.Current.CancellationToken);

        response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
    }

    private Task<(Guid EventId, string Title)> CreateEventAsync() =>
        CreateEventWithStartAsync($"Endpoint Event {Guid.NewGuid():N}", DateTimeOffset.UtcNow.AddDays(2));

    private async Task<(Guid EventId, string Title)> CreateEventWithStartAsync(string title, DateTimeOffset startAtUtc)
    {
        var request = new
        {
            title,
            description = "Endpoint test event",
            startAtUtc,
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

    private async Task UseTestUserAsync(Guid sub)
    {
        fixture.ApiClient.DefaultRequestHeaders.Remove(TestAuthHandler.SubHeader);
        fixture.ApiClient.DefaultRequestHeaders.Add(TestAuthHandler.SubHeader, sub.ToString());

        var meResponse = await fixture.ApiClient.GetAsync("/me", TestContext.Current.CancellationToken);
        meResponse.StatusCode.ShouldBe(HttpStatusCode.OK);
    }
}
