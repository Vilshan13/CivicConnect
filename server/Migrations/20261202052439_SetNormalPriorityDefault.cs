using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CivicConnect.Api.Migrations;

/// <inheritdoc />
public partial class _20261202052439_SetNormalPriorityDefault : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("UPDATE \"Reports\" SET \"Priority\" = 'Normal' WHERE \"Priority\" = '';");

        migrationBuilder.AlterColumn<string>(
            name: "Priority",
            table: "Reports",
            type: "character varying(20)",
            maxLength: 20,
            nullable: false,
            defaultValue: "Normal",
            oldClrType: typeof(string),
            oldType: "text");

        migrationBuilder.CreateIndex(
            name: "IX_Departments_Name",
            table: "Departments",
            column: "Name",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropIndex(
            name: "IX_Departments_Name",
            table: "Departments");

        migrationBuilder.AlterColumn<string>(
            name: "Priority",
            table: "Reports",
            type: "text",
            nullable: false,
            oldClrType: typeof(string),
            oldType: "character varying(20)",
            oldMaxLength: 20,
            oldDefaultValue: "Normal");
    }
}
