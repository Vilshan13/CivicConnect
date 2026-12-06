using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public sealed class CreateIssueCategoryRequest
{
    [Required]
    [MaxLength(80)]
    public string Name { get; set; } = string.Empty;
}
