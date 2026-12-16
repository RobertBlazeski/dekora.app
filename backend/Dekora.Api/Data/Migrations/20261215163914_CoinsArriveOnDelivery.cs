using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class CoinsArriveOnDelivery : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Coins used to be credited when an order was placed. Now they arrive on delivery
            // (and spent coins come back on cancel). Correct existing balances once: remove coins
            // from orders that aren't delivered yet, and return coins spent on cancelled orders.
            migrationBuilder.Sql(@"
UPDATE ""AspNetUsers"" AS u
SET ""Points"" = GREATEST(0, u.""Points"" - x.adj)
FROM (
    SELECT ""CustomerId"",
           SUM(CASE WHEN ""Status"" <> 'Delivered' THEN ""PointsEarned"" ELSE 0 END)
         - SUM(CASE WHEN ""Status"" = 'Cancelled' THEN ""PointsSpent"" ELSE 0 END) AS adj
    FROM ""Orders""
    WHERE ""CustomerId"" IS NOT NULL
    GROUP BY ""CustomerId""
) AS x
WHERE u.""Id"" = x.""CustomerId"" AND x.adj <> 0;");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
