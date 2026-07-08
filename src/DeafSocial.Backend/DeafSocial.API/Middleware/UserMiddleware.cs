using DeafSocial.Api.Endpoints.EndpointAttributes;
using DeafSocial.Domain.Abstractions.Infrastructure.Repositories;
using DeafSocial.Domain.Abstractions.Services;
using DeafSocial.Domain.Entities;
using DeafSocial.Domain.Models;
using System.Security.Claims;

namespace DeafSocial.Api.Middleware;

public sealed class UserMiddleware(
    CurrentUser currentUser,
    IUserRepository userRepository,
    RequestContext requestContext,
    ICacheService cacheService,
    ILogger<UserMiddleware> logger) : IMiddleware
{
    public async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        var endpoint = context.GetEndpoint();
        if (endpoint?.Metadata.GetMetadata<ExcludeUserMiddlewareAttribute>() is not null)
        {
            await next(context);
            return;
        }

        await ResolveCurrentUserAsync(context);

        // Stamp every log line emitted for the rest of this request with who it belongs to and
        // its correlation id, so framework/EF logs (which don't run through our catch block) are
        // attributable to a user and request. CorrelationId is set upstream by
        // ExceptionLoggingMiddleware; UserId is set just above.
        using (logger.BeginScope(new Dictionary<string, object>
        {
            ["UserId"] = requestContext.UserId ?? "anonymous",
            ["CorrelationId"] = requestContext.CorrelationId ?? string.Empty,
        }))
        {
            await next(context);
        }
    }

    private async Task ResolveCurrentUserAsync(HttpContext context)
    {
        var principal = context.User;

        if (principal?.Identity?.IsAuthenticated != true)
        {
            SetGuest();
            return;
        }

        // Prefer Cognito "sub" (stable UUID). Fallback to NameIdentifier only if it looks like a Guid.
        var sub = principal.FindFirstValue("sub");
        var nameId = principal.FindFirstValue(ClaimTypes.NameIdentifier);

        var userIdClaim = sub
            ?? (Guid.TryParse(nameId, out _) ? nameId : null);

        if (userIdClaim is null)
        {
            // choose your behavior: throw, SetGuest(), or 401.
            throw new ArgumentException("No suitable user id claim found (expected 'sub' or guid-like NameIdentifier).");
        }

        if (!Guid.TryParse(userIdClaim, out var cognitoSub))
        {
            throw new ArgumentException($"User id claim was not a Guid: '{userIdClaim}'.");
        }

        var cacheKey = $"user:{cognitoSub}";
        var user = await cacheService.GetOrCreateAsync(
            cacheKey,
            (ct) => new ValueTask<User?>(userRepository.GetByCognitoSub(cognitoSub)));

        if (user is null)
        {
            SetGuest();
        }
        else
        {
            currentUser.IsAuthenticated = true;
            currentUser.UserId = user.Id;
            currentUser.Name = user.Name;
            currentUser.Email = user.Email;
            requestContext.UserId = user.Id.ToString();
        }
    }

    private void SetGuest()
    {
        currentUser.IsAuthenticated = false;
        currentUser.Name = "Guest";
        currentUser.UserId = Guid.Empty;
        currentUser.Email = null;
        requestContext.UserId = "anonymous";
    }
}
