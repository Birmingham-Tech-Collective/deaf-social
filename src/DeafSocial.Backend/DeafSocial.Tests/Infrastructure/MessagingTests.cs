using DeafSocial.Application.Messaging;
using Microsoft.Extensions.DependencyInjection;
using Shouldly;

namespace DeafSocial.Tests.Infrastructure;

// Regression coverage for DEA-33: MediatR was replaced with a hand-rolled Sender to drop the
// commercial license warning. These assert the replacement dispatches a request to its registered
// handler (the behaviour every endpoint relies on) and fails loudly when no handler is registered.
public class MessagingTests
{
    public sealed record Ping(string Text) : IRequest<string>;

    public sealed class PingHandler : IRequestHandler<Ping, string>
    {
        public Task<string> Handle(Ping request, CancellationToken cancellationToken) =>
            Task.FromResult($"pong:{request.Text}");
    }

    public sealed record Unregistered : IRequest<string>;

    private static ISender BuildSender()
    {
        var services = new ServiceCollection();
        services.AddApplicationMessaging(typeof(MessagingTests).Assembly);
        return services.BuildServiceProvider().GetRequiredService<ISender>();
    }

    [Fact]
    public async Task Send_DispatchesToRegisteredHandler()
    {
        var sender = BuildSender();

        var result = await sender.Send(new Ping("hi"));

        result.ShouldBe("pong:hi");
    }

    [Fact]
    public async Task Send_WhenNoHandlerRegistered_Throws()
    {
        var sender = BuildSender();

        await Should.ThrowAsync<InvalidOperationException>(() => sender.Send(new Unregistered()));
    }
}
