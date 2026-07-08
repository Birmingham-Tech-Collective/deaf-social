using System.Reflection;
using Microsoft.Extensions.DependencyInjection;

namespace DeafSocial.Application.Messaging;

public static class MessagingModule
{
    /// <summary>
    /// Registers <see cref="ISender"/> and scans the given assemblies for every
    /// <see cref="IRequestHandler{TRequest,TResponse}"/> implementation, registering each as scoped.
    /// Replaces <c>AddMediatR(...)</c>.
    /// </summary>
    public static IServiceCollection AddApplicationMessaging(
        this IServiceCollection services, params Assembly[] assemblies)
    {
        if (assemblies.Length == 0)
        {
            assemblies = [typeof(MessagingModule).Assembly];
        }

        services.AddScoped<ISender, Sender>();

        foreach (var type in assemblies.SelectMany(a => a.DefinedTypes))
        {
            if (type is { IsAbstract: false, IsInterface: false, IsGenericTypeDefinition: false })
            {
                foreach (var handlerInterface in type.ImplementedInterfaces.Where(IsRequestHandlerInterface))
                {
                    services.AddScoped(handlerInterface, type);
                }
            }
        }

        return services;
    }

    private static bool IsRequestHandlerInterface(Type type) =>
        type.IsGenericType && type.GetGenericTypeDefinition() == typeof(IRequestHandler<,>);
}
