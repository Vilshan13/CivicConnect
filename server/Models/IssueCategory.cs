using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public class IssueCategory
{
    public int Id { get; set; }

    [Required]
    [MaxLength(80)]
    public string Name { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;
}
