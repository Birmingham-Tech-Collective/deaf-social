
namespace DeafSocial.Infrastructure.ExternalApi;

[Serializable]
internal class ExternalApiException : Exception
{
    public ExternalApiException()
    {
    }

    public ExternalApiException(string? message) : base(message)
    {
    }

    public ExternalApiException(string? message, Exception? innerException) : base(message, innerException)
    {
    }
}