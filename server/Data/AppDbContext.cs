using CivicConnect.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CivicConnect.Api.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser>
{
    public DbSet<CitizenNotification> CitizenNotifications { get; set; } = null!;

    public DbSet<ReportStatusHistory> ReportStatusHistories { get; set; } = null!;

    public DbSet<Report> Reports { get; set; } = null!;

    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<CitizenNotification>()
            .HasOne(notification => notification.Citizen)
            .WithMany()
            .HasForeignKey(notification => notification.CitizenId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.Entity<CitizenNotification>()
            .HasOne(notification => notification.Report)
            .WithMany()
            .HasForeignKey(notification => notification.ReportId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
