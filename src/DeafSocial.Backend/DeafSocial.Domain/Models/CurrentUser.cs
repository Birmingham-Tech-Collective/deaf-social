namespace DeafSocial.Domain.Models;

public class CurrentUser
{
    public bool IsAuthenticated { get; set; }
    public string Name { get; set; } = string.Empty;    
    public Guid UserId { get; set; }
    public string? Email { get; set; }
}