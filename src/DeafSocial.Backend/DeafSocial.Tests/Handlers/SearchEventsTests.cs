using Ardalis.Result;
using AutoFixture;
using AutoFixture.AutoMoq;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Moq;
using NetTopologySuite.Geometries;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class SearchEventsTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly SearchEvents.Handler _sut;

    public SearchEventsTests()
    {
        _fixture = new Fixture().Customize(new AutoMoqCustomization { ConfigureMembers = true });
        _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
            .ForEach(b => _fixture.Behaviors.Remove(b));
        _fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        _fixture.Customize<Coordinate>(_ => _.FromFactory(() => new Coordinate(0, 0)));
        _fixture.Customize<Point>(_ => _.FromFactory(() => new Point(0, 0) { SRID = 4326 }));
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

        var result = await _sut.Handle(
            new SearchEvents.Command(request),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.Page.ShouldBe(1);
        result.Value.PageSize.ShouldBe(100);
        result.Value.TotalPages.ShouldBe(0);
        captured.ShouldNotBeNull();
        captured!.Page.ShouldBe(1);
        captured.PageSize.ShouldBe(100);
    }
}
