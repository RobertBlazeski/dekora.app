using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddColourTranslations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "ProductColors",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameSq",
                table: "ProductColors",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "ProductColorGroups",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameSq",
                table: "ProductColorGroups",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "ProductColors");

            migrationBuilder.DropColumn(
                name: "NameSq",
                table: "ProductColors");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "ProductColorGroups");

            migrationBuilder.DropColumn(
                name: "NameSq",
                table: "ProductColorGroups");
        }
    }
}
