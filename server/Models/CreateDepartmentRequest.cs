using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public sealed class CreateDepartmentRequest
{
    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }
}
