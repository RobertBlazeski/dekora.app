using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SalesVersionsFamiliesSetsReminders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<List<Guid>>(
                name: "PinnedProductIds",
                table: "ShopSettings",
                type: "uuid[]",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SeasonsJson",
                table: "ShopSettings",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<int>(
                name: "RoseCount",
                table: "ProductSizes",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ColorFamily",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FamilyKey",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FamilyLabel",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FamilyLabelEn",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "FamilyLabelSq",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "HasBear",
                table: "Products",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "HasRoses",
                table: "Products",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "HasSweets",
                table: "Products",
                type: "boolean",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "RefusedAtDoor",
                table: "Orders",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<List<Guid>>(
                name: "PinnedProductIds",
                table: "Categories",
                type: "uuid[]",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "GiftSets",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Name = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    NameEn = table.Column<string>(type: "text", nullable: true),
                    NameSq = table.Column<string>(type: "text", nullable: true),
                    Description = table.Column<string>(type: "text", nullable: false),
                    DescriptionEn = table.Column<string>(type: "text", nullable: true),
                    DescriptionSq = table.Column<string>(type: "text", nullable: true),
                    Audience = table.Column<string>(type: "text", nullable: false),
                    ProductIds = table.Column<List<Guid>>(type: "uuid[]", nullable: false),
                    ProductSizes = table.Column<List<string>>(type: "text[]", nullable: false),
                    Active = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_GiftSets", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "OccasionReminders",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OrderId = table.Column<Guid>(type: "uuid", nullable: true),
                    Email = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                    Name = table.Column<string>(type: "text", nullable: false),
                    Locale = table.Column<string>(type: "text", nullable: false),
                    Occasion = table.Column<string>(type: "text", nullable: false),
                    Month = table.Column<int>(type: "integer", nullable: false),
                    Day = table.Column<int>(type: "integer", nullable: false),
                    ConsentAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    LastSentYear = table.Column<int>(type: "integer", nullable: true),
                    UnsubscribeToken = table.Column<string>(type: "text", nullable: false),
                    UnsubscribedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_OccasionReminders", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_OccasionReminders_Month_Day",
                table: "OccasionReminders",
                columns: new[] { "Month", "Day" });

            migrationBuilder.CreateIndex(
                name: "IX_OccasionReminders_UnsubscribeToken",
                table: "OccasionReminders",
                column: "UnsubscribeToken",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "GiftSets");

            migrationBuilder.DropTable(
                name: "OccasionReminders");

            migrationBuilder.DropColumn(
                name: "PinnedProductIds",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "SeasonsJson",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "RoseCount",
                table: "ProductSizes");

            migrationBuilder.DropColumn(
                name: "ColorFamily",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "FamilyKey",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "FamilyLabel",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "FamilyLabelEn",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "FamilyLabelSq",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "HasBear",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "HasRoses",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "HasSweets",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "RefusedAtDoor",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "PinnedProductIds",
                table: "Categories");
        }
    }
}
