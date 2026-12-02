using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace CivicConnect.Api.Migrations;

/// <inheritdoc />
public partial class _20261202051311_AddDepartmentAssignmentAndPriority : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "AssignedOfficerId",
            table: "Reports",
            type: "text",
            nullable: true);

        migrationBuilder.AddColumn<int>(
            name: "DepartmentId",
            table: "Reports",
            type: "integer",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "Priority",
            table: "Reports",
            type: "text",
            nullable: false,
            defaultValue: "");

        migrationBuilder.CreateTable(
            name: "Departments",
            columns: table => new
            {
                Id = table.Column<int>(type: "integer", nullable: false)
                    .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                IsActive = table.Column<bool>(type: "boolean", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Departments", x => x.Id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_Reports_AssignedOfficerId",
            table: "Reports",
            column: "AssignedOfficerId");

        migrationBuilder.CreateIndex(
            name: "IX_Reports_DepartmentId",
            table: "Reports",
            column: "DepartmentId");

        migrationBuilder.AddForeignKey(
            name: "FK_Reports_AspNetUsers_AssignedOfficerId",
            table: "Reports",
            column: "AssignedOfficerId",
            principalTable: "AspNetUsers",
            principalColumn: "Id",
            onDelete: ReferentialAction.SetNull);

        migrationBuilder.AddForeignKey(
            name: "FK_Reports_Departments_DepartmentId",
            table: "Reports",
            column: "DepartmentId",
            principalTable: "Departments",
            principalColumn: "Id",
            onDelete: ReferentialAction.SetNull);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_Reports_AspNetUsers_AssignedOfficerId",
            table: "Reports");

        migrationBuilder.DropForeignKey(
            name: "FK_Reports_Departments_DepartmentId",
            table: "Reports");

        migrationBuilder.DropTable(
            name: "Departments");

        migrationBuilder.DropIndex(
            name: "IX_Reports_AssignedOfficerId",
            table: "Reports");

        migrationBuilder.DropIndex(
            name: "IX_Reports_DepartmentId",
            table: "Reports");

        migrationBuilder.DropColumn(
            name: "AssignedOfficerId",
            table: "Reports");

        migrationBuilder.DropColumn(
            name: "DepartmentId",
            table: "Reports");

        migrationBuilder.DropColumn(
            name: "Priority",
            table: "Reports");
    }
}
