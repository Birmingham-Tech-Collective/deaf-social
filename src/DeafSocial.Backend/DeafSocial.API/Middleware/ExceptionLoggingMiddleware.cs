namespace DeafSocial.Api.Middleware;

public sealed class ExceptionLoggingMiddleware(ILogger<ExceptionLoggingMiddleware> logger) : IMiddleware
{
    private const string CorrelationIdHeaderName = "X-Correlation-ID";

    public async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        // Extract or create correlation ID
        var correlationId = context.Request.Headers.TryGetValue(CorrelationIdHeaderName, out var headerValues)
            ? headerValues.ToString()
            : Guid.NewGuid().ToString();

        // Add to response header for client reference
        context.Response.Headers[CorrelationIdHeaderName] = correlationId;

        // Get RequestContext and set correlation ID
        var requestContext = context.RequestServices.GetRequiredService<RequestContext>();
        requestContext.CorrelationId = correlationId;

        // Add correlation ID to logging scope
        using (logger.BeginScope(new Dictionary<string, object>
        {
            { "CorrelationId", correlationId }
        }))
        {
            try
            {
                await next(context);
            }
            catch (Exception ex)
            {
                var errorId = Guid.NewGuid().ToString();

                logger.LogError(ex,
                    "Unhandled exception occurred. Error ID: {ErrorId}. Correlation ID: {CorrelationId}. User ID: {UserId}. Path: {Path} {Method}",
                    errorId, requestContext.CorrelationId, requestContext.UserId, context.Request.Path, context.Request.Method);

                context.Response.StatusCode = StatusCodes.Status500InternalServerError;
                context.Response.ContentType = "application/json";

                await context.Response.WriteAsJsonAsync(new
                {
                    error = "An unexpected error occurred",
                    errorId = errorId,
                    correlationId = requestContext.CorrelationId,
                    timestamp = DateTime.UtcNow
                });
            }
        }
    }
}
