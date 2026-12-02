using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace CivicConnect.Api.Models;

public class CitizenNotification
{
    public int Id { get; set; }

    [Required]
    public string CitizenId { get; set; } = string.Empty;

    public int ReportId { get; set; }

    [Required]
    [MaxLength(1000)]
    public string Message { get; set; } = string.Empty;

    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;

    public bool IsRead { get; set; }

    [JsonIgnore]
    public ApplicationUser Citizen { get; set; } = null!;

    [JsonIgnore]
    public Report Report { get; set; } = null!;
}
