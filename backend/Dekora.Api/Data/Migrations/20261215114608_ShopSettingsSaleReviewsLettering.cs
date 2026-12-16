using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ShopSettingsSaleReviewsLettering : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ApprovedAt",
                table: "Reviews",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CoinsAwarded",
                table: "Reviews",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "Status",
                table: "Reviews",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<bool>(
                name: "CardEnabled",
                table: "Products",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            migrationBuilder.AddColumn<string>(
                name: "LetteringType",
                table: "Products",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "PersonalisationFee",
                table: "Orders",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "PromoCode",
                table: "Orders",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "PromoDiscount",
                table: "Orders",
                type: "numeric",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateTable(
                name: "DmLeads",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ProductId = table.Column<Guid>(type: "uuid", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_DmLeads", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "ShopSettings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DeliveryFee = table.Column<decimal>(type: "numeric", nullable: false),
                    FreeDeliveryOver = table.Column<decimal>(type: "numeric", nullable: true),
                    UsualDeliveryText = table.Column<string>(type: "text", nullable: false),
                    Weekdays = table.Column<List<string>>(type: "text[]", nullable: false),
                    ClosedDates = table.Column<List<DateOnly>>(type: "date[]", nullable: false),
                    CoinsPer100Den = table.Column<int>(type: "integer", nullable: false),
                    CoinValueDen = table.Column<decimal>(type: "numeric", nullable: false),
                    CoinsForReview = table.Column<int>(type: "integer", nullable: false),
                    CoinsMinimumToSpend = table.Column<int>(type: "integer", nullable: false),
                    PersonalisationFreeUntil = table.Column<DateOnly>(type: "date", nullable: true),
                    PersonalisationPrice = table.Column<decimal>(type: "numeric", nullable: false),
                    RibbonMaxLetters = table.Column<int>(type: "integer", nullable: false),
                    BalloonMaxLetters = table.Column<int>(type: "integer", nullable: false),
                    AutoApproveReviews = table.Column<bool>(type: "boolean", nullable: false),
                    SaleEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    SaleName = table.Column<string>(type: "text", nullable: false),
                    SaleNameEn = table.Column<string>(type: "text", nullable: true),
                    SaleNameSq = table.Column<string>(type: "text", nullable: true),
                    SalePercent = table.Column<int>(type: "integer", nullable: false),
                    SaleStartsAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    SaleEndsAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                    SaleCategories = table.Column<List<string>>(type: "text[]", nullable: false),
                    PromoEnabled = table.Column<bool>(type: "boolean", nullable: false),
                    PromoCode = table.Column<string>(type: "text", nullable: true),
                    PromoPercent = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShopSettings", x => x.Id);
                });
            // Reviews already in the shop stay visible (they were published before approval existed);
            // they're marked as rewarded so approving can't hand out coins for them now.
            migrationBuilder.Sql("UPDATE \"Reviews\" SET \"Status\" = 1, \"ApprovedAt\" = \"CreatedAt\", \"CoinsAwarded\" = TRUE;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "DmLeads");

            migrationBuilder.DropTable(
                name: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "ApprovedAt",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "CoinsAwarded",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "Status",
                table: "Reviews");

            migrationBuilder.DropColumn(
                name: "CardEnabled",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "LetteringType",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "PersonalisationFee",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "PromoCode",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "PromoDiscount",
                table: "Orders");
        }
    }
}
