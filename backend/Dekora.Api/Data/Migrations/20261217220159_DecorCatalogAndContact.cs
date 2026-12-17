using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class DecorCatalogAndContact : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<DateOnly>(
                name: "EventDate",
                table: "DecorRequests",
                type: "date",
                nullable: true,
                oldClrType: typeof(DateOnly),
                oldType: "date");

            migrationBuilder.AddColumn<string>(
                name: "ContactVia",
                table: "DecorRequests",
                type: "character varying(10)",
                maxLength: 10,
                nullable: false,
                defaultValue: "phone");

            migrationBuilder.AddColumn<Guid>(
                name: "DecorItemId",
                table: "DecorRequests",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Instagram",
                table: "DecorRequests",
                type: "character varying(40)",
                maxLength: 40,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Source",
                table: "DecorRequests",
                type: "character varying(12)",
                maxLength: 12,
                nullable: false,
                defaultValue: "designer");

            migrationBuilder.CreateTable(
                name: "DecorItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Slug = table.Column<string>(type: "character varying(90)", maxLength: 90, nullable: false),
                    Title = table.Column<string>(type: "character varying(120)", maxLength: 120, nullable: false),
                    TitleEn = table.Column<string>(type: "text", nullable: true),
                    TitleSq = table.Column<string>(type: "text", nullable: true),
                    Description = table.Column<string>(type: "text", nullable: false),
                    DescriptionEn = table.Column<string>(type: "text", nullable: true),
                    DescriptionSq = table.Column<string>(type: "text", nullable: true),
                    Occasion = table.Column<string>(type: "character varying(12)", maxLength: 12, nullable: false),
                    Images = table.Column<List<string>>(type: "text[]", nullable: false),
                    PriceFrom = table.Column<decimal>(type: "numeric(10,2)", precision: 10, scale: 2, nullable: true),
                    IsVisible = table.Column<bool>(type: "boolean", nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DecorItems", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_DecorItems_Slug",
                table: "DecorItems",
                column: "Slug",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DecorItems");

            migrationBuilder.DropColumn(
                name: "ContactVia",
                table: "DecorRequests");

            migrationBuilder.DropColumn(
                name: "DecorItemId",
                table: "DecorRequests");

            migrationBuilder.DropColumn(
                name: "Instagram",
                table: "DecorRequests");

            migrationBuilder.DropColumn(
                name: "Source",
                table: "DecorRequests");

            migrationBuilder.AlterColumn<DateOnly>(
                name: "EventDate",
                table: "DecorRequests",
                type: "date",
                nullable: false,
                defaultValue: new DateOnly(1, 1, 1),
                oldClrType: typeof(DateOnly),
                oldType: "date",
                oldNullable: true);
        }
    }
}
