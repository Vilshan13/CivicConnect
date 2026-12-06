using CivicConnect.Api.Models;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CivicConnect.Api.Data;

public class AppDbContext : IdentityDbContext<ApplicationUser>
{
    public DbSet<CitizenNotification> CitizenNotifications { get; set; } = null!;

    public DbSet<ReportStatusHistory> ReportStatusHistories { get; set; } = null!;

    public DbSet<Department> Departments { get; set; } = null!;
    public DbSet<IssueCategory> IssueCategories { get; set; } = null!;
    public DbSet<PilotArea> PilotAreas { get; set; } = null!;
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

        builder.Entity<Report>()
            .HasOne(report => report.Department)
            .WithMany(department => department.Reports)
            .HasForeignKey(report => report.DepartmentId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<Report>()
            .HasOne(report => report.AssignedOfficer)
            .WithMany()
            .HasForeignKey(report => report.AssignedOfficerId)
            .OnDelete(DeleteBehavior.SetNull);

        builder.Entity<Report>()
            .Property(report => report.Priority)
            .HasDefaultValue("Normal");

        builder.Entity<Department>()
            .HasIndex(department => department.Name)
            .IsUnique();

        builder.Entity<IssueCategory>()
            .HasIndex(category => category.Name)
            .IsUnique();

        builder.Entity<PilotArea>()
            .HasIndex(area => area.Name)
            .IsUnique();
    }
}
