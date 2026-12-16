using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SlugsTeamAccessLegalMarketing : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "DmGreeting",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DmGreetingEn",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "DmGreetingSq",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GoogleAnalyticsId",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "GoogleSiteVerification",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MetaPixelId",
                table: "ShopSettings",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Slug",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AdminAccess",
                table: "AspNetUsers",
                type: "text",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "LegalPages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Key = table.Column<string>(type: "text", nullable: false),
                    Body = table.Column<string>(type: "text", nullable: false),
                    BodyEn = table.Column<string>(type: "text", nullable: true),
                    BodySq = table.Column<string>(type: "text", nullable: true),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_LegalPages", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Products_Slug",
                table: "Products",
                column: "Slug",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_LegalPages_Key",
                table: "LegalPages",
                column: "Key",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "LegalPages");

            migrationBuilder.DropIndex(
                name: "IX_Products_Slug",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "DmGreeting",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "DmGreetingEn",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "DmGreetingSq",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "GoogleAnalyticsId",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "GoogleSiteVerification",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "MetaPixelId",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "Slug",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "AdminAccess",
                table: "AspNetUsers");
        }
    }
}
