using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SizesSeasonsSuggestions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DescriptionEn",
                table: "ProductSizes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DescriptionSq",
                table: "ProductSizes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameEn",
                table: "ProductSizes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NameSq",
                table: "ProductSizes",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "NoShopSale",
                table: "ProductSizes",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "CustomSizeMax",
                table: "Products",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "CustomSizeMin",
                table: "Products",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<List<decimal>>(
                name: "CustomSizeStepFee",
                table: "Products",
                type: "numeric[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<List<int>>(
                name: "CustomSizeStepUpTo",
                table: "Products",
                type: "integer[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<string>(
                name: "CustomSizeUnitLabelEn",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CustomSizeUnitLabelSq",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "SuggestionStats",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Date = table.Column<DateOnly>(type: "date", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    Shown = table.Column<int>(type: "integer", nullable: false),
                    Added = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SuggestionStats", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SuggestionStats_Date_ProductId",
                table: "SuggestionStats",
                columns: new[] { "Date", "ProductId" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SuggestionStats");

            migrationBuilder.DropColumn(
                name: "DescriptionEn",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "DescriptionSq",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "NameEn",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "NameSq",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "NoShopSale",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "CustomSizeMax",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomSizeMin",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomSizeStepFee",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomSizeStepUpTo",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomSizeUnitLabelEn",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "CustomSizeUnitLabelSq",
                table: "Products");
        }
    }
}
