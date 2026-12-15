using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class CoinRulesSignupBonus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "SignupBonusCoins",
                table: "ShopSettings",
                type: "integer",
                nullable: false,
                defaultValue: 20);
            // Owner's coin rules: 1 coin per 10 den, 1 coin = 1 den, from 300 coins; +30 per review; free delivery over 3000.
            migrationBuilder.Sql("UPDATE \"ShopSettings\" SET \"CoinsPer100Den\" = 10, \"CoinValueDen\" = 1, \"CoinsMinimumToSpend\" = 300, \"CoinsForReview\" = 30, \"FreeDeliveryOver\" = 3000;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SignupBonusCoins",
                table: "ShopSettings");
        }
    }
}
