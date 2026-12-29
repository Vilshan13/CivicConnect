using CivicConnect.Api.Models;
using CivicConnect.Api.Data;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Npgsql;
using System.Diagnostics;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

var databaseUrl = Environment.GetEnvironmentVariable("DATABASE_URL");
var connectionString = builder.Configuration.GetConnectionString("DefaultConnection");
if (!string.IsNullOrWhiteSpace(databaseUrl))
{
    var databaseUri = new Uri(databaseUrl);
    var credentials = databaseUri.UserInfo.Split(':', 2);
    var isLocalDatabase = databaseUri.Host is "localhost" or "127.0.0.1" or "::1";
    connectionString = new NpgsqlConnectionStringBuilder
    {
        Host = databaseUri.Host,
        Port = databaseUri.IsDefaultPort ? 5432 : databaseUri.Port,
        Database = Uri.UnescapeDataString(databaseUri.AbsolutePath.TrimStart('/')),
        Username = Uri.UnescapeDataString(credentials[0]),
        Password = Uri.UnescapeDataString(credentials.Length > 1 ? credentials[1] : ""),
        // Hosted PostgreSQL providers such as Supabase require TLS.
        SslMode = isLocalDatabase ? SslMode.Prefer : SslMode.Require,
        MaxPoolSize = 10
    }.ConnectionString;
}

var webRootPath = builder.Environment.WebRootPath
    ?? Path.Combine(builder.Environment.ContentRootPath, "wwwroot");
var useVercelBlob = builder.Configuration["Storage:Provider"] == "VercelBlob";
if (!useVercelBlob)
    Directory.CreateDirectory(Path.Combine(webRootPath, "uploads"));

// Add services to the container.
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddAuthorization();

builder.Services
    .AddIdentityApiEndpoints<ApplicationUser>()
    .AddRoles<IdentityRole>()
    .AddEntityFrameworkStores<AppDbContext>();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();
    var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
    var db = services.GetRequiredService<AppDbContext>();

    if (app.Configuration.GetValue<bool>("Database:ApplyMigrations"))
        await db.Database.MigrateAsync();

    if (!await db.IssueCategories.AnyAsync())
    {
        db.IssueCategories.AddRange(new[]
        {
            new IssueCategory { Name = "Road damage" },
            new IssueCategory { Name = "Waste" },
            new IssueCategory { Name = "Blocked drain" },
            new IssueCategory { Name = "Streetlight" },
            new IssueCategory { Name = "Other" }
        });
        await db.SaveChangesAsync();
    }

    if (!await db.PilotAreas.AnyAsync())
    {
        db.PilotAreas.AddRange(Enumerable.Range(1, 15)
            .Select(number => new PilotArea { Name = $"Colombo {number:00}" }));
        await db.SaveChangesAsync();
    }

    foreach (var roleName in new[] { "Citizen", "Officer", "Administrator" })
    {
        if (!await roleManager.RoleExistsAsync(roleName))
        {
            var result = await roleManager.CreateAsync(new IdentityRole(roleName));
            if (!result.Succeeded)
                throw new InvalidOperationException(
                    string.Join(", ", result.Errors.Select(error => error.Description)));
        }
    }

    var email = app.Configuration["OfficerSeed:Email"];
    var password = app.Configuration["OfficerSeed:Password"];

    if (!string.IsNullOrWhiteSpace(email) &&
        !string.IsNullOrWhiteSpace(password))
    {
        var officer = await userManager.FindByEmailAsync(email);

        if (officer is null)
        {
            officer = new ApplicationUser { UserName = email, Email = email };
            var result = await userManager.CreateAsync(officer, password);

            if (!result.Succeeded)
                throw new InvalidOperationException(
                    string.Join(", ", result.Errors.Select(error => error.Description)));
        }

        if (!await userManager.IsInRoleAsync(officer, "Officer"))
        {
            var result = await userManager.AddToRoleAsync(officer, "Officer");

            if (!result.Succeeded)
                throw new InvalidOperationException(
                    string.Join(", ", result.Errors.Select(error => error.Description)));
        }
    }

    var administratorEmail = app.Configuration["AdministratorSeed:Email"];
    var administratorPassword = app.Configuration["AdministratorSeed:Password"];

    if (!string.IsNullOrWhiteSpace(administratorEmail) &&
        !string.IsNullOrWhiteSpace(administratorPassword))
    {
        var administrator = await userManager.FindByEmailAsync(administratorEmail);

        if (administrator is null)
        {
            administrator = new ApplicationUser
            {
                UserName = administratorEmail,
                Email = administratorEmail
            };

            var createResult = await userManager.CreateAsync(
                administrator,
                administratorPassword);

            if (!createResult.Succeeded)
                throw new InvalidOperationException(
                    string.Join(", ", createResult.Errors.Select(error => error.Description)));
        }

        if (!await userManager.IsInRoleAsync(administrator, "Administrator"))
        {
            var roleResult = await userManager.AddToRoleAsync(
                administrator,
                "Administrator");

            if (!roleResult.Succeeded)
                throw new InvalidOperationException(
                    string.Join(", ", roleResult.Errors.Select(error => error.Description)));
        }
    }
}

app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/app-config", () => new
{
    maxPhotoSizeMb = useVercelBlob ? 4 : 5
});

app.MapGroup("/api/auth").MapIdentityApi<ApplicationUser>();


app.MapGet("/api/auth/me", async Task<IResult> (
    ClaimsPrincipal user,
    UserManager<ApplicationUser> userManager) =>
{
    var userId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(userId))
    {
        return Results.Unauthorized();
    }

    var account = await userManager.FindByIdAsync(userId);

    if (account is null)
    {
        return Results.Unauthorized();
    }

    var roles = await userManager.GetRolesAsync(account);

    return Results.Ok(new
    {
        id = account.Id,
        email = account.Email,
        roles
    });
})
.RequireAuthorization();

app.MapPost("/api/auth/citizen-register",
    async Task<IResult> (
        RegisterCitizenRequest request,
        UserManager<ApplicationUser> userManager,
        RoleManager<IdentityRole> roleManager) =>
{
    if (string.IsNullOrWhiteSpace(request.Email) ||
        string.IsNullOrWhiteSpace(request.Password))
    {
        return Results.BadRequest(new
        {
            message = "Email and password are required."
        });
    }

    const string citizenRole = "Citizen";

    if (!await roleManager.RoleExistsAsync(citizenRole))
    {
        var roleResult = await roleManager.CreateAsync(
            new IdentityRole(citizenRole));

        if (!roleResult.Succeeded)
        {
            return Results.BadRequest(roleResult.Errors);
        }
    }

    var email = request.Email.Trim();
    var user = new ApplicationUser
    {
        UserName = email,
        Email = email
    };

    var createResult = await userManager.CreateAsync(user, request.Password);
    if (!createResult.Succeeded)
    {
        return Results.BadRequest(createResult.Errors);
    }

    var roleAssignment = await userManager.AddToRoleAsync(user, citizenRole);
    if (!roleAssignment.Succeeded)
    {
        await userManager.DeleteAsync(user);
        return Results.Problem(detail: "Could not assign the Citizen role.");
    }

    return Results.Ok(new
    {
        user.Id,
        user.Email,
        role = citizenRole
    });
});

app.MapGet("/api/notifications", async Task<IResult> (
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    var notifications = await db.CitizenNotifications
        .Where(notification => notification.CitizenId == citizenId)
        .OrderByDescending(notification => notification.CreatedAtUtc)
        .Select(notification => new
        {
            notification.Id,
            notification.ReportId,
            reportTitle = notification.Report.Title,
            notification.Message,
            notification.CreatedAtUtc,
            notification.IsRead
        })
        .ToListAsync();

    return Results.Ok(notifications);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapPatch("/api/notifications/{id:int}/read", async Task<IResult> (
    int id,
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    var notification = await db.CitizenNotifications
        .FirstOrDefaultAsync(item => item.Id == id && item.CitizenId == citizenId);

    if (notification is null)
    {
        return Results.NotFound();
    }

    notification.IsRead = true;
    await db.SaveChangesAsync();

    return Results.NoContent();
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapGet("/api/reports", async Task<IResult> (
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    var reports = await db.Reports
        .Where(report => report.CitizenId == citizenId)
        .OrderByDescending(report => report.CreatedAtUtc)
        .ToListAsync();

    return Results.Ok(reports);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapGet("/api/reports/{id:int}", async Task<IResult> (
    int id,
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    var report = await db.Reports
        .Include(report => report.StatusHistory)
        .FirstOrDefaultAsync(report =>
            report.Id == id && report.CitizenId == citizenId);

    if (report is null)
    {
        return Results.NotFound();
    }

    return Results.Ok(report);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapGet("/api/officer/reports", async Task<IResult> (
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var reportsQuery = db.Reports.AsQueryable();

    if (!user.IsInRole("Administrator"))
    {
        var officerId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(officerId))
        {
            return Results.Unauthorized();
        }

        reportsQuery = reportsQuery.Where(report => report.AssignedOfficerId == officerId);
    }

    var reports = await reportsQuery
        .Include(report => report.StatusHistory)
        .Include(report => report.Department)
        .Include(report => report.AssignedOfficer)
        .OrderByDescending(report => report.CreatedAtUtc)
        .ToListAsync();

    return Results.Ok(reports.Select(report => new
    {
        report.Id,
        report.Title,
        report.Description,
        report.Category,
        report.AreaName,
        report.Latitude,
        report.Longitude,
        report.PhotoPath,
        report.Status,
        report.CreatedAtUtc,
        report.DepartmentId,
        departmentName = report.Department?.Name,
        report.AssignedOfficerId,
        assignedOfficerEmail = report.AssignedOfficer?.Email,
        report.Priority,
        statusHistory = report.StatusHistory
            .OrderBy(history => history.ChangedAtUtc)
            .Select(history => new
            {
                history.Id,
                history.ReportId,
                history.PreviousStatus,
                history.NewStatus,
                history.Note,
                history.ChangedAtUtc
            })
    }));
})
.RequireAuthorization(policy =>
    policy.RequireRole("Officer", "Administrator"));

app.MapGet("/api/admin/departments", async Task<IResult> (
    AppDbContext db) =>
{
    var departments = await db.Departments
        .OrderBy(department => department.Name)
        .Select(department => new
        {
            department.Id,
            department.Name,
            department.Description,
            department.IsActive
        })
        .ToListAsync();

    return Results.Ok(departments);
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPatch("/api/admin/departments/{id:int}/active", async Task<IResult> (
    int id,
    UpdateDepartmentStatusRequest request,
    AppDbContext db) =>
{
    var department = await db.Departments.FindAsync(id);

    if (department is null)
    {
        return Results.NotFound();
    }

    department.IsActive = request.IsActive;
    await db.SaveChangesAsync();

    return Results.Ok(new
    {
        department.Id,
        department.Name,
        department.Description,
        department.IsActive
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapGet("/api/admin/users", async Task<IResult> (
    UserManager<ApplicationUser> userManager) =>
{
    var users = await userManager.Users
        .OrderBy(account => account.Email)
        .ToListAsync();
    var userSummaries = new List<object>();

    foreach (var account in users)
    {
        var roles = await userManager.GetRolesAsync(account);
        userSummaries.Add(new
        {
            account.Id,
            account.Email,
            roles,
            isAdministrator = roles.Contains("Administrator")
        });
    }

    return Results.Ok(userSummaries);
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPatch("/api/admin/users/{id}/officer-access", async Task<IResult> (
    string id,
    UpdateOfficerAccessRequest request,
    UserManager<ApplicationUser> userManager) =>
{
    var account = await userManager.FindByIdAsync(id);

    if (account is null)
    {
        return Results.NotFound();
    }

    var roles = await userManager.GetRolesAsync(account);
    if (roles.Contains("Administrator"))
    {
        return Results.BadRequest(new
        {
            message = "Administrator access cannot be changed from this screen."
        });
    }

    var alreadyHasOfficerAccess = roles.Contains("Officer");
    if (alreadyHasOfficerAccess != request.Enabled)
    {
        var result = request.Enabled
            ? await userManager.AddToRoleAsync(account, "Officer")
            : await userManager.RemoveFromRoleAsync(account, "Officer");

        if (!result.Succeeded)
        {
            return Results.BadRequest(new
            {
                message = string.Join(" ", result.Errors.Select(error => error.Description))
            });
        }
    }

    return Results.Ok(new
    {
        account.Id,
        account.Email,
        roles = await userManager.GetRolesAsync(account)
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapDelete("/api/admin/users/{id}", async Task<IResult> (
    string id,
    UserManager<ApplicationUser> userManager,
    AppDbContext db) =>
{
    var account = await userManager.FindByIdAsync(id);
    if (account is null)
    {
        return Results.NotFound();
    }

    var roles = await userManager.GetRolesAsync(account);
    if (roles.Contains("Administrator"))
    {
        return Results.BadRequest(new
        {
            message = "Administrator accounts cannot be deleted from this screen."
        });
    }

    if (!roles.Contains("Citizen"))
    {
        return Results.BadRequest(new
        {
            message = "Only Citizen accounts can be deleted from this screen."
        });
    }

    await using var transaction = await db.Database.BeginTransactionAsync();

    // Keep reports, but remove the deleted account's citizen and officer links first.
    await db.Reports
        .Where(report => report.CitizenId == account.Id)
        .ExecuteUpdateAsync(update => update.SetProperty(report => report.CitizenId, (string?)null));
    await db.Reports
        .Where(report => report.AssignedOfficerId == account.Id)
        .ExecuteUpdateAsync(update => update.SetProperty(report => report.AssignedOfficerId, (string?)null));

    var deleteResult = await userManager.DeleteAsync(account);
    if (!deleteResult.Succeeded)
    {
        await transaction.RollbackAsync();
        return Results.BadRequest(new
        {
            message = string.Join(" ", deleteResult.Errors.Select(error => error.Description))
        });
    }

    await transaction.CommitAsync();
    return Results.NoContent();
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapGet("/api/categories", async Task<IResult> (AppDbContext db) =>
{
    var categories = await db.IssueCategories
        .Where(category => category.IsActive)
        .OrderBy(category => category.Name)
        .Select(category => new { category.Id, category.Name })
        .ToListAsync();

    return Results.Ok(categories);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapGet("/api/admin/categories", async Task<IResult> (AppDbContext db) =>
{
    var categories = await db.IssueCategories
        .OrderBy(category => category.Name)
        .Select(category => new
        {
            category.Id,
            category.Name,
            category.IsActive
        })
        .ToListAsync();

    return Results.Ok(categories);
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPost("/api/admin/categories", async Task<IResult> (
    CreateIssueCategoryRequest request,
    AppDbContext db) =>
{
    var name = request.Name?.Trim();

    if (string.IsNullOrWhiteSpace(name) || name.Length > 80)
    {
        return Results.BadRequest(new
        {
            message = "Category name is required and must be 80 characters or fewer."
        });
    }

    var alreadyExists = await db.IssueCategories
        .AnyAsync(category => category.Name.ToLower() == name.ToLower());

    if (alreadyExists)
    {
        return Results.Conflict(new
        {
            message = "A category with this name already exists."
        });
    }

    var category = new IssueCategory { Name = name, IsActive = true };
    db.IssueCategories.Add(category);
    await db.SaveChangesAsync();

    return Results.Created($"/api/admin/categories/{category.Id}", new
    {
        category.Id,
        category.Name,
        category.IsActive
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPatch("/api/admin/categories/{id:int}/active", async Task<IResult> (
    int id,
    UpdateIssueCategoryStatusRequest request,
    AppDbContext db) =>
{
    var category = await db.IssueCategories.FindAsync(id);

    if (category is null)
    {
        return Results.NotFound();
    }

    category.IsActive = request.IsActive;
    await db.SaveChangesAsync();

    return Results.Ok(new
    {
        category.Id,
        category.Name,
        category.IsActive
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapGet("/api/areas", async Task<IResult> (AppDbContext db) =>
{
    var areas = await db.PilotAreas
        .Where(area => area.IsActive)
        .OrderBy(area => area.Name)
        .Select(area => new { area.Id, area.Name })
        .ToListAsync();

    return Results.Ok(areas);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapGet("/api/admin/areas", async Task<IResult> (AppDbContext db) =>
{
    var areas = await db.PilotAreas
        .OrderBy(area => area.Name)
        .Select(area => new { area.Id, area.Name, area.IsActive })
        .ToListAsync();

    return Results.Ok(areas);
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPost("/api/admin/areas", async Task<IResult> (
    CreatePilotAreaRequest request,
    AppDbContext db) =>
{
    var name = request.Name?.Trim();

    if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
    {
        return Results.BadRequest(new
        {
            message = "Pilot area name is required and must be 100 characters or fewer."
        });
    }

    var alreadyExists = await db.PilotAreas
        .AnyAsync(area => area.Name.ToLower() == name.ToLower());

    if (alreadyExists)
    {
        return Results.Conflict(new
        {
            message = "A pilot area with this name already exists."
        });
    }

    var area = new PilotArea { Name = name, IsActive = true };
    db.PilotAreas.Add(area);
    await db.SaveChangesAsync();

    return Results.Created($"/api/admin/areas/{area.Id}", new
    {
        area.Id,
        area.Name,
        area.IsActive
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPatch("/api/admin/areas/{id:int}/active", async Task<IResult> (
    int id,
    UpdatePilotAreaStatusRequest request,
    AppDbContext db) =>
{
    var area = await db.PilotAreas.FindAsync(id);

    if (area is null)
    {
        return Results.NotFound();
    }

    area.IsActive = request.IsActive;
    await db.SaveChangesAsync();

    return Results.Ok(new { area.Id, area.Name, area.IsActive });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPost("/api/admin/departments", async Task<IResult> (
    CreateDepartmentRequest request,
    AppDbContext db) =>
{
    var name = request.Name?.Trim();

    if (string.IsNullOrWhiteSpace(name) || name.Length > 100)
    {
        return Results.BadRequest(new
        {
            message = "Department name is required and must be 100 characters or fewer."
        });
    }

    if (request.Description?.Length > 500)
    {
        return Results.BadRequest(new
        {
            message = "Department description must be 500 characters or fewer."
        });
    }

    var alreadyExists = await db.Departments
        .AnyAsync(department => department.Name.ToLower() == name.ToLower());

    if (alreadyExists)
    {
        return Results.Conflict(new
        {
            message = "A department with this name already exists."
        });
    }

    var department = new Department
    {
        Name = name,
        Description = string.IsNullOrWhiteSpace(request.Description)
            ? null
            : request.Description.Trim(),
        IsActive = true
    };

    db.Departments.Add(department);
    await db.SaveChangesAsync();

    return Results.Created($"/api/admin/departments/{department.Id}", new
    {
        department.Id,
        department.Name,
        department.Description,
        department.IsActive
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapGet("/api/officer/departments", async Task<IResult> (
    AppDbContext db) =>
{
    var departments = await db.Departments
        .Where(department => department.IsActive)
        .OrderBy(department => department.Name)
        .Select(department => new { department.Id, department.Name })
        .ToListAsync();

    return Results.Ok(departments);
})
.RequireAuthorization(policy =>
    policy.RequireRole("Officer", "Administrator"));

app.MapGet("/api/officer/officers", async Task<IResult> (
    UserManager<ApplicationUser> userManager) =>
{
    var officers = await userManager.GetUsersInRoleAsync("Officer");

    return Results.Ok(officers
        .OrderBy(officer => officer.Email)
        .Select(officer => new { officer.Id, officer.Email }));
})
.RequireAuthorization(policy =>
    policy.RequireRole("Officer", "Administrator"));

app.MapPatch("/api/reports/{id:int}/assignment", async Task<IResult> (
    int id,
    AssignReportRequest request,
    AppDbContext db,
    UserManager<ApplicationUser> userManager) =>
{
    var report = await db.Reports.FirstOrDefaultAsync(item => item.Id == id);

    if (report is null)
    {
        return Results.NotFound();
    }

    var validPriorities = new[] { "Low", "Normal", "High" };
    var priority = validPriorities.FirstOrDefault(value =>
        value.Equals(request.Priority?.Trim(), StringComparison.OrdinalIgnoreCase));

    if (priority is null)
    {
        return Results.BadRequest(new
        {
            message = "Priority must be Low, Normal, or High."
        });
    }

    Department? department = null;
    if (request.DepartmentId is int departmentId)
    {
        department = await db.Departments.FindAsync(departmentId);

        if (department is null ||
            (!department.IsActive && department.Id != report.DepartmentId))
        {
            return Results.BadRequest(new
            {
                message = "Select an active department. An inactive department can only remain on its existing report."
            });
        }
    }

    ApplicationUser? assignedOfficer = null;
    var assignedOfficerId = string.IsNullOrWhiteSpace(request.AssignedOfficerId)
        ? null
        : request.AssignedOfficerId.Trim();

    if (assignedOfficerId is not null)
    {
        assignedOfficer = await userManager.FindByIdAsync(assignedOfficerId);

        if (assignedOfficer is null ||
            !await userManager.IsInRoleAsync(assignedOfficer, "Officer"))
        {
            return Results.BadRequest(new
            {
                message = "Select a valid officer account."
            });
        }
    }

    var changed = report.DepartmentId != department?.Id ||
        report.AssignedOfficerId != assignedOfficer?.Id ||
        report.Priority != priority;

    if (changed)
    {
        report.DepartmentId = department?.Id;
        report.AssignedOfficerId = assignedOfficer?.Id;
        report.Priority = priority;

        if (!string.IsNullOrWhiteSpace(report.CitizenId))
        {
            var assignmentMessage = department is null
                ? "The team assignment on your report was updated."
                : $"Your report was assigned to {department.Name}.";

            db.CitizenNotifications.Add(new CitizenNotification
            {
                CitizenId = report.CitizenId,
                ReportId = report.Id,
                Message = $"{assignmentMessage} Priority: {priority}.",
                CreatedAtUtc = DateTime.UtcNow,
                IsRead = false
            });
        }

        await db.SaveChangesAsync();
    }

    return Results.Ok(new
    {
        report.Id,
        report.DepartmentId,
        departmentName = department?.Name,
        report.AssignedOfficerId,
        assignedOfficerEmail = assignedOfficer?.Email,
        report.Priority
    });
})
.RequireAuthorization(policy => policy.RequireRole("Administrator"));

app.MapPatch("/api/reports/{id:int}/status",
    async Task<IResult> (
        int id,
        UpdateReportStatusRequest request,
        ClaimsPrincipal user,
        AppDbContext db) =>
{
    var report = await db.Reports.FindAsync(id);

    if (report is null)
    {
        return Results.NotFound();
    }

    if (!user.IsInRole("Administrator"))
    {
        var officerId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrWhiteSpace(officerId))
        {
            return Results.Unauthorized();
        }

        if (report.AssignedOfficerId != officerId)
        {
            return Results.Forbid();
        }
    }

    var allowedStatuses = new[]
    {
        "Under Review",
        "Assigned",
        "In Progress",
        "Resolved"
    };

    if (!allowedStatuses.Contains(request.Status))
    {
        return Results.BadRequest(new
        {
            message = "Status must be Under Review, Assigned, In Progress, or Resolved."
        });
    }

    if (request.Note?.Length > 500)
    {
        return Results.BadRequest(new
        {
            message = "Note must be 500 characters or fewer."
        });
    }

    var previousStatus = report.Status;
    var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

    if (previousStatus == request.Status && note is null)
    {
        return Results.Ok(report);
    }

    report.Status = request.Status;

    db.ReportStatusHistories.Add(new ReportStatusHistory
    {
        ReportId = report.Id,
        PreviousStatus = previousStatus,
        NewStatus = report.Status,
        Note = note,
        ChangedAtUtc = DateTime.UtcNow
    });

    if (!string.IsNullOrWhiteSpace(report.CitizenId))
    {
        var message = previousStatus == report.Status
            ? $"There is an update on your report, {report.Status}."
            : $"Your report status changed to {report.Status}.";

        if (note is not null)
        {
            message = $"{message} {note}";
        }

        db.CitizenNotifications.Add(new CitizenNotification
        {
            CitizenId = report.CitizenId,
            ReportId = report.Id,
            Message = message,
            CreatedAtUtc = DateTime.UtcNow,
            IsRead = false
        });
    }

    await db.SaveChangesAsync();

    return Results.Ok(report);
})
.RequireAuthorization(policy =>
    policy.RequireRole("Officer", "Administrator"));

app.MapPost("/api/reports", async Task<IResult> (
    Report report,
    ClaimsPrincipal user,
    AppDbContext db) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    var requestedCategory = report.Category?.Trim();
    if (string.IsNullOrWhiteSpace(requestedCategory))
    {
        return Results.BadRequest(new
        {
            message = "Choose an active issue category."
        });
    }

    var activeCategory = await db.IssueCategories.FirstOrDefaultAsync(category =>
        category.IsActive && category.Name.ToLower() == requestedCategory.ToLower());

    if (activeCategory is null)
    {
        return Results.BadRequest(new
        {
            message = "Choose an active issue category."
        });
    }

    var requestedArea = report.AreaName?.Trim();
    if (string.IsNullOrWhiteSpace(requestedArea))
    {
        return Results.BadRequest(new { message = "Choose an active pilot area." });
    }

    var activeArea = await db.PilotAreas.FirstOrDefaultAsync(area =>
        area.IsActive && area.Name.ToLower() == requestedArea.ToLower());

    if (activeArea is null)
    {
        return Results.BadRequest(new { message = "Choose an active pilot area." });
    }

    report.Id = 0;
    report.CitizenId = citizenId;
    report.Category = activeCategory.Name;
    report.AreaName = activeArea.Name;
    report.CreatedAtUtc = DateTime.UtcNow;
    report.Status = "Submitted";
    report.PhotoPath = null;
    report.StatusHistory.Clear();

    report.StatusHistory.Add(new ReportStatusHistory
    {
        PreviousStatus = null,
        NewStatus = report.Status,
        Note = "Report submitted"
    });

    db.Reports.Add(report);
    await db.SaveChangesAsync();

    return Results.Created($"/api/reports/{report.Id}", report);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"));

app.MapPost("/api/reports/with-photo", async Task<IResult> (
    [FromForm] CreateReportWithPhotoRequest request,
    ClaimsPrincipal user,
    AppDbContext db,
    IWebHostEnvironment environment) =>
{
    var citizenId = user.FindFirstValue(ClaimTypes.NameIdentifier);

    if (string.IsNullOrWhiteSpace(citizenId))
    {
        return Results.Unauthorized();
    }

    if (string.IsNullOrWhiteSpace(request.Title) || request.Title.Length > 120 ||
        string.IsNullOrWhiteSpace(request.Description) || request.Description.Length > 2000 ||
        string.IsNullOrWhiteSpace(request.Category) || request.Category.Length > 80 ||
        string.IsNullOrWhiteSpace(request.AreaName) || request.AreaName.Length > 100 ||
        !double.IsFinite(request.Latitude) || request.Latitude is < -90 or > 90 ||
        !double.IsFinite(request.Longitude) || request.Longitude is < -180 or > 180)
    {
        return Results.BadRequest(new { message = "Check the report details and location." });
    }

    var requestedCategory = request.Category.Trim();
    var activeCategory = await db.IssueCategories.FirstOrDefaultAsync(category =>
        category.IsActive && category.Name.ToLower() == requestedCategory.ToLower());

    if (activeCategory is null)
    {
        return Results.BadRequest(new { message = "Choose an active issue category." });
    }

    var requestedArea = request.AreaName.Trim();
    var activeArea = await db.PilotAreas.FirstOrDefaultAsync(area =>
        area.IsActive && area.Name.ToLower() == requestedArea.ToLower());

    if (activeArea is null)
    {
        return Results.BadRequest(new { message = "Choose an active pilot area." });
    }

    var photo = request.Photo;
    if (photo is null || photo.Length == 0)
    {
        return Results.BadRequest(new { message = "Choose a photo to upload." });
    }

    var maxPhotoSizeMb = useVercelBlob ? 4 : 5;
    var maxPhotoSizeBytes = maxPhotoSizeMb * 1024L * 1024;
    if (photo.Length > maxPhotoSizeBytes)
    {
        return Results.BadRequest(new { message = $"The image must be {maxPhotoSizeMb} MB or smaller." });
    }

    var contentType = photo.ContentType.ToLowerInvariant();
    var extension = contentType switch
    {
        "image/jpeg" => ".jpg",
        "image/png" => ".png",
        "image/webp" => ".webp",
        _ => null
    };

    if (extension is null)
    {
        return Results.BadRequest(new { message = "Choose a JPG, PNG, or WebP image." });
    }

    var header = new byte[12];
    int headerLength;
    await using (var input = photo.OpenReadStream())
    {
        headerLength = await input.ReadAsync(header);
    }

    var validSignature = contentType switch
    {
        "image/jpeg" => headerLength >= 3 &&
            header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
        "image/png" => headerLength >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E &&
            header[3] == 0x47 && header[4] == 0x0D && header[5] == 0x0A &&
            header[6] == 0x1A && header[7] == 0x0A,
        "image/webp" => headerLength >= 12 &&
            header[0] == 'R' && header[1] == 'I' && header[2] == 'F' && header[3] == 'F' &&
            header[8] == 'W' && header[9] == 'E' && header[10] == 'B' && header[11] == 'P',
        _ => false
    };

    if (!validSignature)
    {
        return Results.BadRequest(new { message = "That file does not appear to be a valid image." });
    }

    var fileName = $"{Guid.NewGuid():N}{extension}";
    string photoPath;
    if (useVercelBlob)
    {
        try
        {
            photoPath = await UploadToVercelBlob(photo, fileName, contentType, environment.ContentRootPath);
        }
        catch (Exception)
        {
            return Results.Problem("Photo storage is unavailable. Please try again.", statusCode: 503);
        }
    }
    else
    {
        var uploadsDirectory = Path.Combine(
            environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"),
            "uploads");
        Directory.CreateDirectory(uploadsDirectory);
        await using var output = File.Create(Path.Combine(uploadsDirectory, fileName));
        await photo.CopyToAsync(output);
        photoPath = $"/uploads/{fileName}";
    }

    var report = new Report
    {
        CitizenId = citizenId,
        Title = request.Title.Trim(),
        Description = request.Description.Trim(),
        Category = activeCategory.Name,
        AreaName = activeArea.Name,
        Latitude = request.Latitude,
        Longitude = request.Longitude,
        PhotoPath = photoPath,
        Status = "Submitted",
        CreatedAtUtc = DateTime.UtcNow
    };

    report.StatusHistory.Add(new ReportStatusHistory
    {
        PreviousStatus = null,
        NewStatus = report.Status,
        Note = "Report submitted"
    });

    db.Reports.Add(report);
    try
    {
        await db.SaveChangesAsync();
    }
    catch
    {
        if (useVercelBlob)
        {
            try
            {
                await RunBlobHelper(environment.ContentRootPath, ["delete", photoPath]);
            }
            catch (Exception)
            {
                // Preserve the original database error if cleanup also fails.
            }
        }
        else
        {
            var uploadsDirectory = Path.Combine(
                environment.WebRootPath ?? Path.Combine(environment.ContentRootPath, "wwwroot"), "uploads");
            File.Delete(Path.Combine(uploadsDirectory, fileName));
        }
        throw;
    }

    return Results.Created($"/api/reports/{report.Id}", report);
})
.RequireAuthorization(policy => policy.RequireRole("Citizen"))
.WithMetadata(new RequestSizeLimitAttribute(6 * 1024 * 1024))
.DisableAntiforgery();

app.Run();

static async Task<string> UploadToVercelBlob(
    IFormFile photo, string fileName, string contentType, string contentRoot)
{
    await using var input = photo.OpenReadStream();
    var result = await RunBlobHelper(contentRoot, ["upload", fileName, contentType], input);
    if (!Uri.TryCreate(result, UriKind.Absolute, out var uri) || uri.Scheme != "https")
        throw new InvalidOperationException("Invalid photo URL.");
    return result;
}

static async Task<string> RunBlobHelper(string contentRoot, string[] arguments, Stream? input = null)
{
    var start = new ProcessStartInfo("node")
    {
        RedirectStandardInput = true,
        RedirectStandardOutput = true,
        RedirectStandardError = true,
        UseShellExecute = false
    };
    start.ArgumentList.Add(Path.Combine(contentRoot, "blob-helper", "storage.mjs"));
    foreach (var argument in arguments)
        start.ArgumentList.Add(argument);

    using var process = Process.Start(start)
        ?? throw new InvalidOperationException("Photo storage could not start.");
    var output = process.StandardOutput.ReadToEndAsync();
    var errors = process.StandardError.ReadToEndAsync();
    if (input is not null)
        await input.CopyToAsync(process.StandardInput.BaseStream);
    process.StandardInput.Close();
    await process.WaitForExitAsync();
    var result = await output;
    await errors;
    if (process.ExitCode != 0)
        throw new InvalidOperationException("Photo storage failed.");
    return result.Trim();
}


record WeatherForecast(DateOnly Date, int TemperatureC, string? Summary)
{
    public int TemperatureF => 32 + (int)(TemperatureC / 0.5556);
}
