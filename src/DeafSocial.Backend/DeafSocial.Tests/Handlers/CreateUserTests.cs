using AutoFixture;
using AutoFixture.AutoMoq;
using DeafSocial.Application.Users;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Entities;
using Moq;
using Shouldly;

namespace DeafSocial.Tests.Handlers;

public class CreateUserTests
{
    private readonly IFixture _fixture;
    private readonly Mock<IUserRepository> _userRepository;
    private readonly CreateUser.Handler _sut;

    public CreateUserTests()
    {
        _fixture = new Fixture().Customize(new AutoMoqCustomization { ConfigureMembers = true });
        _fixture.Behaviors.OfType<ThrowingRecursionBehavior>().ToList()
            .ForEach(b => _fixture.Behaviors.Remove(b));
        _fixture.Behaviors.Add(new OmitOnRecursionBehavior());
        _userRepository = _fixture.Freeze<Mock<IUserRepository>>();
        _sut = _fixture.Create<CreateUser.Handler>();
    }

    [Fact]
    public async Task Handle_ReturnsCreatedUserId()
    {
        var command = _fixture.Create<CreateUser.Command>();
        var createdUser = _fixture.Build<User>()
            .With(u => u.Id, Guid.NewGuid())
            .Create();

        _userRepository.Setup(repo => repo.AddUser(
                command.Name,
                command.Email,
                Guid.Empty,
                command.Name))
            .ReturnsAsync(createdUser);

        var result = await _sut.Handle(command, CancellationToken.None);

        result.Id.ShouldBe(createdUser.Id);
    }
}
