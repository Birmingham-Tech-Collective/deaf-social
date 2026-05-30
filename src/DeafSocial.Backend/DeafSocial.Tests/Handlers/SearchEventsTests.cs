using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using DeafSocial.Tests.Support;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class SearchEventsTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly SearchEvents.Handler _sut;

    public SearchEventsTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _sut = _fixture.Create<SearchEvents.Handler>();
    }

    [Fact]
    public async Task Handle_NormalizesPaginationAndReturnsResponse()
    {
        var request = _fixture.Build<SearchEvents.SearchEventsRequest>()
            .With(r => r.Page, 0)
            .With(r => r.PageSize, 500)
            .Create();
        SearchEventsData? captured = null;

        _eventRepository.Setup(repo => repo.SearchEvents(It.IsAny<SearchEventsData>()))
            .Callback<SearchEventsData>(data => captured = data)
            .ReturnsAsync(new SearchEventsResult(Array.Empty<Event>(), 0));
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();

        var result = await _sut.Handle(
            new SearchEvents.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.Page.ShouldBe(1);
        result.Value.PageSize.ShouldBe(100);
        result.Value.TotalPages.ShouldBe(0);
        captured.ShouldNotBeNull();
        captured!.Page.ShouldBe(1);
        captured.PageSize.ShouldBe(100);
    }

    [Fact]
    public async Task Handle_WhenOnlyMyEventsAndUserNotAuthenticated_ReturnsUnauthorized()
    {
        var request = _fixture.Build<SearchEvents.SearchEventsRequest>()
            .With(r => r.OnlyMyEvents, true)
            .Create();
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, false)
            .Create();

        var result = await _sut.Handle(
            new SearchEvents.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
    }

    [Fact]
    public async Task Handle_WhenOnlyMyEvents_PassesForUserIdToRepository()
    {
        // Regression: the handler previously used OrganiserUserId for the "my events" filter,
        // which only returned events the user organised.  It now uses ForUserId, which also
        // includes events the user has RSVPd to.  This test ensures the correct field is set.
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var request = _fixture.Build<SearchEvents.SearchEventsRequest>()
            .With(r => r.OnlyMyEvents, true)
            .Create();
        SearchEventsData? captured = null;

        _eventRepository.Setup(repo => repo.SearchEvents(It.IsAny<SearchEventsData>()))
            .Callback<SearchEventsData>(data => captured = data)
            .ReturnsAsync(new SearchEventsResult(Array.Empty<Event>(), 0));

        var result = await _sut.Handle(
            new SearchEvents.Command(request, currentUser),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        captured.ShouldNotBeNull();
        captured!.ForUserId.ShouldBe(currentUser.UserId);
        captured.OrganiserUserId.ShouldBeNull();
    }

    [Fact]
    public async Task Handle_WhenSortDescendingTrue_PassesSortDescendingToRepository()
    {
        var currentUser = _fixture.Build<CurrentUser>()
            .With(user => user.IsAuthenticated, true)
            .With(user => user.UserId, Guid.NewGuid())
            .Create();
        var request = _fixture.Build<SearchEvents.SearchEventsRequest>()
            .With(r => r.OnlyMyEvents, false)
            .With(r => r.SortDescending, true)
            .Create();
        SearchEventsData? captured = null;

        _eventRepository.Setup(repo => repo.SearchEvents(It.IsAny<SearchEventsData>()))
            .Callback<SearchEventsData>(data => captured = data)
            .ReturnsAsync(new SearchEventsResult(Array.Empty<Event>(), 0));

        await _sut.Handle(
            new SearchEvents.Command(request, currentUser),
            CancellationToken.None);

        captured.ShouldNotBeNull();
        captured!.SortDescending.ShouldBeTrue();
    }
}
