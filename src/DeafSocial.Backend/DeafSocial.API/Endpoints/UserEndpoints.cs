using DeafSocial.Application.Users;
using MediatR;

namespace DeafSocial.Api.Endpoints;

public static class UserEndpoints
{
    public static void MapUserEndpoints(this WebApplication app)
    {
        app.MapPost("/users", async (CreateUserRequest request, ISender sender) =>
        {
            // Placeholder logic to create a new user
            var result = await sender.Send(new CreateUser.Command(request.Name, request.Email));
            return Results.Created($"/users/{result}", new { Id = result, request.Name });
        })
        .WithName("CreateUser")
        .WithTags("Users")
        .WithOpenApi();
    }
}

public sealed record CreateUserRequest(string Name, string Email);
