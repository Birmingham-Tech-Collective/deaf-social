namespace DeafSocial.Application.Messaging;

/// <summary>
/// Dispatches a request to its registered <see cref="IRequestHandler{TRequest,TResponse}"/>.
/// Drop-in replacement for MediatR's <c>ISender</c> (the <c>Send</c> subset the app uses).
/// </summary>
public interface ISender
{
    Task<TResponse> Send<TResponse>(IRequest<TResponse> request, CancellationToken cancellationToken = default);
}
