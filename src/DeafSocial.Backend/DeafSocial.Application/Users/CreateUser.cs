using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using MediatR;

namespace DeafSocial.Application.Users;

public static class CreateUser
{
    public sealed record Command(string Name, string Email) : IRequest<Response>;
    public sealed record Response(Guid Id);

    public sealed class Handler : IRequestHandler<Command, Response>
    {
        private readonly IUserRepository _userRepository;

        public Handler(IUserRepository userRepository)
        {
            _userRepository = userRepository;
        }

        public async Task<Response> Handle(Command request, CancellationToken cancellationToken)
        {
            var response = await _userRepository.AddUser(
                request.Name, 
                request.Email,
                "test",
                request.Name);
            return new Response(response.Id);
        }
    }
}
