using System;
using System.Collections.Generic;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddGiftAddonsAndReviewReminder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<List<Guid>>(
                name: "AddonProductIds",
                table: "Products",
                type: "uuid[]",
                nullable: false,
                defaultValueSql: "'{}'");

            migrationBuilder.AddColumn<bool>(
                name: "IsAddon",
                table: "Products",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "ReviewReminderSentAt",
                table: "Orders",
                type: "timestamp with time zone",
                nullable: true);

            // Orders delivered before this change already got the review email right away.
            migrationBuilder.Sql("""UPDATE "Orders" SET "ReviewReminderSentAt" = "StatusUpdatedAt" WHERE "Status" = 'Delivered';""");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AddonProductIds",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "IsAddon",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "ReviewReminderSentAt",
                table: "Orders");
        }
    }
}
