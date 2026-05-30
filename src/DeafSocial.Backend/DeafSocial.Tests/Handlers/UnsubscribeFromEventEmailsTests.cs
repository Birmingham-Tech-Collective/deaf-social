using Ardalis.Result;
using AutoFixture;
using DeafSocial.Application.Users;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using DeafSocial.Tests.Support;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class UnsubscribeFromEventEmailsTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IUserRepository> _userRepository;
    private readonly Mock<IUnsubscribeTokenService> _unsubscribeTokenService;
    private readonly UnsubscribeFromEventEmails.Handler _sut;

    public UnsubscribeFromEventEmailsTests()
    {
        _fixture = TestFixtureFactory.CreateAutoMoq();
        _userRepository = _fixture.Freeze<Mock<IUserRepository>>();
        _unsubscribeTokenService = _fixture.Freeze<Mock<IUnsubscribeTokenService>>();
        _sut = _fixture.Create<UnsubscribeFromEventEmails.Handler>();
    }

    [Fact]
    public async Task Handle_WhenTokenInvalid_ReturnsUnauthorized()
    {
        var userId = Guid.NewGuid();
        _unsubscribeTokenService.Setup(s => s.ValidateToken(userId, "bad-token")).Returns(false);

        var result = await _sut.Handle(
            new UnsubscribeFromEventEmails.Command(userId, "bad-token"),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Unauthorized);
        _userRepository.Verify(r => r.UpdateUser(It.IsAny<User>()), Times.Never);
    }

    [Fact]
    public async Task Handle_WhenUserNotFound_ReturnsNotFound()
    {
        var userId = Guid.NewGuid();
        _unsubscribeTokenService.Setup(s => s.ValidateToken(userId, "valid-token")).Returns(true);
        _userRepository.Setup(r => r.GetById(userId)).ReturnsAsync((User?)null);

        var result = await _sut.Handle(
            new UnsubscribeFromEventEmails.Command(userId, "valid-token"),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.NotFound);
    }

    [Fact]
    public async Task Handle_WhenUserSubscribed_SetsPreferenceOffAndReturnsSuccess()
    {
        var userId = Guid.NewGuid();
        var user = new User { Id = userId, ReceiveEventUpdateEmails = true };

        _unsubscribeTokenService.Setup(s => s.ValidateToken(userId, "valid-token")).Returns(true);
        _userRepository.Setup(r => r.GetById(userId)).ReturnsAsync(user);

        var result = await _sut.Handle(
            new UnsubscribeFromEventEmails.Command(userId, "valid-token"),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        user.ReceiveEventUpdateEmails.ShouldBeFalse();
        _userRepository.Verify(r => r.UpdateUser(user), Times.Once);
    }

    [Fact]
    public async Task Handle_WhenUserAlreadyUnsubscribed_ReturnsSuccessWithoutUpdate()
    {
        // Idempotent — second unsubscribe is a no-op
        var userId = Guid.NewGuid();
        var user = new User { Id = userId, ReceiveEventUpdateEmails = false };

        _unsubscribeTokenService.Setup(s => s.ValidateToken(userId, "valid-token")).Returns(true);
        _userRepository.Setup(r => r.GetById(userId)).ReturnsAsync(user);

        var result = await _sut.Handle(
            new UnsubscribeFromEventEmails.Command(userId, "valid-token"),
            CancellationToken.None);

        result.Status.ShouldBe(ResultStatus.Ok);
        _userRepository.Verify(r => r.UpdateUser(It.IsAny<User>()), Times.Never);
    }
}
