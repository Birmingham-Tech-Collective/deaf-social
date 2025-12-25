namespace DeafSocial.Domain.Abstractions.Infrastructure;

public interface ISecretsManagerClient
{
    string GetDbConnectionString();   
}
