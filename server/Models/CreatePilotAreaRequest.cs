using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public sealed class CreatePilotAreaRequest
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;
}
