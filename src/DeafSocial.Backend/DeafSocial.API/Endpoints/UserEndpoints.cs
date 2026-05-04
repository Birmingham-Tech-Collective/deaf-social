using DeafSocial.Application.Users;
using MediatR;

namespace DeafSocial.Api.Endpoints;

public static class UserEndpoints
{
    public static void MapUserEndpoints(this WebApplication app)
    {
        app.MapPost("/unsubscribe", Unsubscribe)
            .WithTags("Users")
            .WithName("Unsubscribe")
            .Produces(200)
            .Produces(401)
            .Produces(404);
    }

    private static async Task<IResult> Unsubscribe(
        Guid userId,
        string token,
        ISender sender)
    {
        var result = await sender.Send(new UnsubscribeFromEventEmails.Command(userId, token));
        return result.ToHttpResult();
    }
}
