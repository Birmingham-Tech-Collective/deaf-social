namespace DeafSocial.Application.Messaging;

/// <summary>
/// Marker for a request (command or query) that produces a <typeparamref name="TResponse"/>.
/// Replaces MediatR's <c>IRequest&lt;T&gt;</c> — see <see cref="ISender"/>.
/// </summary>
public interface IRequest<out TResponse>;
