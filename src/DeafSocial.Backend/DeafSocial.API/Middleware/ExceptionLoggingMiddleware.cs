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

        try
        {
            await next(context);
        }
        catch (Exception ex)
        {
            var errorId = Guid.NewGuid().ToString();

            // Add correlation ID and user ID to logging scope for structured logs
            using (logger.BeginScope(new Dictionary<string, object>
            {
                { "CorrelationId", correlationId },
                { "UserId", requestContext.UserId ?? "anonymous" }
            }))
            {
                logger.LogError(ex,
                    "Unhandled exception occurred. Error ID: {ErrorId}. Path: {Path} {Method}",
                    errorId, context.Request.Path, context.Request.Method);
            }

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
