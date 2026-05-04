using Ardalis.Result;
using DeafSocial.Domain.Abstractions.Infrastructure;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using MediatR;

namespace DeafSocial.Application.Users;

public static class UnsubscribeFromEventEmails
{
    public sealed record Command(Guid UserId, string Token) : IRequest<Result>;

    public sealed class Handler(
        IUserRepository userRepository,
        IUnsubscribeTokenService unsubscribeTokenService)
        : IRequestHandler<Command, Result>
    {
        public async Task<Result> Handle(Command command, CancellationToken cancellationToken)
        {
            if (!unsubscribeTokenService.ValidateToken(command.UserId, command.Token))
            {
                return Result.Unauthorized();
            }

            var user = await userRepository.GetById(command.UserId);
            if (user is null)
            {
                return Result.NotFound();
            }

            if (!user.ReceiveEventUpdateEmails)
            {
                return Result.Success();
            }

            user.ReceiveEventUpdateEmails = false;
            await userRepository.UpdateUser(user);

            return Result.Success();
        }
    }
}
