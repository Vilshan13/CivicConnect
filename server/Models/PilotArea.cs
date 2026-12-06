using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public class PilotArea
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}
