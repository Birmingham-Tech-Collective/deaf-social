using DeafSocial.Domain.Entities;
using System.Security.Claims;

namespace DeafSocial.Api.Auth;

public interface IMeUserResolver
{
    Task<User> ResolveAsync(ClaimsPrincipal principal, HttpContext httpContext);
}
