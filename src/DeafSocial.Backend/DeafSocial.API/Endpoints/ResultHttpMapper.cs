using Ardalis.Result;

namespace DeafSocial.Api.Endpoints;

public static class ResultHttpMapper
{
    public static Microsoft.AspNetCore.Http.IResult ToHttpResult<T>(
        this Result<T> result,
        Func<T, string>? createdLocationFactory = null)
    {
        return result.Status switch
        {
            ResultStatus.Ok => Results.Ok(result.Value),
            ResultStatus.Created => createdLocationFactory is null
                ? Results.Created(string.Empty, result.Value)
                : Results.Created(createdLocationFactory(result.Value), result.Value),
            ResultStatus.NotFound => Results.NotFound(),
            ResultStatus.Unauthorized => Results.Unauthorized(),
            ResultStatus.Forbidden => Results.Forbid(),
            ResultStatus.Conflict => Results.Conflict(),
            ResultStatus.Invalid => Results.BadRequest(result.ValidationErrors),
            ResultStatus.Error => Results.BadRequest(result.Errors),
            _ => Results.Problem("Unexpected result status.")
        };
    }

    public static Microsoft.AspNetCore.Http.IResult ToHttpResult(this Result result)
    {
        return result.Status switch
        {
            ResultStatus.Ok => Results.Ok(),
            ResultStatus.NoContent => Results.NoContent(),
            ResultStatus.NotFound => Results.NotFound(),
            ResultStatus.Unauthorized => Results.Unauthorized(),
            ResultStatus.Forbidden => Results.Forbid(),
            ResultStatus.Conflict => Results.Conflict(),
            ResultStatus.Invalid => Results.BadRequest(result.ValidationErrors),
            ResultStatus.Error => Results.BadRequest(result.Errors),
            _ => Results.Problem("Unexpected result status.")
        };
    }
}
