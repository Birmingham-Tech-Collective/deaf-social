namespace DeafSocial.Api.Endpoints.EndpointAttributes;

[AttributeUsage(AttributeTargets.Method, AllowMultiple = false, Inherited = false)]
public class ExcludeUserMiddlewareAttribute : Attribute;
