using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BouquetBuilder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BouquetBuilderJson",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "BuilderSeeded",
                table: "ShopSettings",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "Unlisted",
                table: "Products",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Design",
                table: "OrderItems",
                type: "text",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BouquetBuilderJson",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "BuilderSeeded",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "Unlisted",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "Design",
                table: "OrderItems");
        }
    }
}
