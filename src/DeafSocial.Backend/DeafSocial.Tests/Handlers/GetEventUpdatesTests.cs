using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Events;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Tests.Support;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class GetEventUpdatesTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IEventRepository> _eventRepository;
    private readonly Mock<IEventUpdateRepository> _updateRepository;
    private readonly GetEventUpdates.Handler _sut;

    public GetEventUpdatesTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _eventRepository = _fixture.Freeze<Mock<IEventRepository>>();
        _updateRepository = _fixture.Freeze<Mock<IEventUpdateRepository>>();
        _sut = _fixture.Create<GetEventUpdates.Handler>();
    }

    [Fact]
    public async Task Handle_WhenEventNotFound_ReturnsNotFound()
    {
        _eventRepository.Setup(r => r.GetById(It.IsAny<Guid>()))
            .ReturnsAsync((Event?)null);

        var result = await _sut.Handle(new GetEventUpdates.Query(Guid.NewGuid()), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenEventExists_ReturnsUpdates()
    {
        var evt = BuildEvent();
        var updates = new List<EventUpdate>
        {
            new() { Id = Guid.NewGuid(), EventId = evt.Id, Message = "Update 1", CreatedAtUtc = DateTimeOffset.UtcNow.AddHours(-1) },
            new() { Id = Guid.NewGuid(), EventId = evt.Id, Message = "Update 2", CreatedAtUtc = DateTimeOffset.UtcNow }
        };

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);
        _updateRepository.Setup(r => r.GetByEventId(evt.Id)).ReturnsAsync(updates);

        var result = await _sut.Handle(new GetEventUpdates.Query(evt.Id), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.Updates.Count.ShouldBe(2);
        result.Value.Updates[0].Message.ShouldBe("Update 1");
        result.Value.Updates[1].Message.ShouldBe("Update 2");
    }

    [Fact]
    public async Task Handle_WhenNoUpdates_ReturnsEmptyList()
    {
        var evt = BuildEvent();

        _eventRepository.Setup(r => r.GetById(evt.Id)).ReturnsAsync(evt);
        _updateRepository.Setup(r => r.GetByEventId(evt.Id))
            .ReturnsAsync(new List<EventUpdate>());

        var result = await _sut.Handle(new GetEventUpdates.Query(evt.Id), CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        result.Value.Updates.ShouldBeEmpty();
    }

    private Event BuildEvent()
        => _fixture.Build<Event>()
            .With(e => e.Id, Guid.NewGuid())
            .With(e => e.Location, new Domain.Entities.Location { LocationType = LocationType.InPerson, LocationName = "Venue" })
            .Create();
}
