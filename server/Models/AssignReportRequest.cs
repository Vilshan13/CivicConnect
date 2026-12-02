using System.ComponentModel.DataAnnotations;

namespace CivicConnect.Api.Models;

public sealed class AssignReportRequest
{
    public int? DepartmentId { get; set; }

    public string? AssignedOfficerId { get; set; }

    [Required]
    [MaxLength(20)]
    public string Priority { get; set; } = "Normal";
}
