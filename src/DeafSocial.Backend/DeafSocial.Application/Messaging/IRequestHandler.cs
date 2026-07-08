namespace DeafSocial.Application.Messaging;

/// <summary>
/// Handles a <typeparamref name="TRequest"/> and returns a <typeparamref name="TResponse"/>.
/// Replaces MediatR's <c>IRequestHandler&lt;TRequest, TResponse&gt;</c>; the method signature is
/// kept identical so handlers only need their <c>using</c> swapped.
/// </summary>
public interface IRequestHandler<in TRequest, TResponse>
    where TRequest : IRequest<TResponse>
{
    Task<TResponse> Handle(TRequest request, CancellationToken cancellationToken);
}
