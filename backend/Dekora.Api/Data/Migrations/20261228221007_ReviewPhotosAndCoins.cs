using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ReviewPhotosAndCoins : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "CoinsForPhotoReview",
                table: "ShopSettings",
                type: "integer",
                nullable: false,
                defaultValue: 100);

            migrationBuilder.AddColumn<int>(
                name: "CoinsAmount",
                table: "Reviews",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateTable(
                name: "ReviewPhotos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    ReviewId = table.Column<Guid>(type: "uuid", nullable: false),
                    FileName = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                    SortOrder = table.Column<int>(type: "integer", nullable: false),
                    Status = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ReviewPhotos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ReviewPhotos_Reviews_ReviewId",
                        column: x => x.ReviewId,
                        principalTable: "Reviews",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ReviewPhotos_FileName",
                table: "ReviewPhotos",
                column: "FileName",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ReviewPhotos_ReviewId",
                table: "ReviewPhotos",
                column: "ReviewId");

            // Owner (Dec 2026): a review is now worth 50 coins (it was 30). Only changed if it
            // still has the old value, so a number she set herself stays.
            migrationBuilder.Sql("UPDATE \"ShopSettings\" SET \"CoinsForReview\" = 50 WHERE \"CoinsForReview\" = 30;");
            // Reviews that already got coins keep them, and are counted as paid (30 then).
            migrationBuilder.Sql("UPDATE \"Reviews\" SET \"CoinsAmount\" = 30 WHERE \"CoinsAwarded\" = TRUE;");
            // The FAQ about coins: the numbers come from Settings ({reviewCoins} and the others are
            // filled in by the shop), and only an approved review of a gift they ordered earns them.
            // Only the exact old sentence is replaced; an answer the owner rewrote stays as it is.
            migrationBuilder.Sql("UPDATE \"FaqEntries\" SET \"Answer\" = replace(\"Answer\", 'Добивате и 20 монети кога ќе отворите профил и 30 за секоја одобрена оценка.', 'Добивате и {signupCoins} монети кога ќе отворите профил, и {reviewCoins} за одобрена оценка на подарок што сте го нарачале ({photoReviewCoins} со фотографија).') WHERE \"Answer\" LIKE '%Добивате и 20 монети кога ќе отворите профил и 30 за секоја одобрена оценка.%';");
            migrationBuilder.Sql("UPDATE \"FaqEntries\" SET \"AnswerEn\" = replace(\"AnswerEn\", 'You also get 20 coins for creating an account and 30 for every approved review.', 'You also get {signupCoins} coins for creating an account, and {reviewCoins} for an approved review of a gift you ordered ({photoReviewCoins} with a photo).') WHERE \"AnswerEn\" LIKE '%You also get 20 coins for creating an account and 30 for every approved review.%';");
            migrationBuilder.Sql("UPDATE \"FaqEntries\" SET \"AnswerSq\" = replace(\"AnswerSq\", 'Merrni edhe 20 monedha kur hapni llogari dhe 30 për çdo vlerësim të miratuar.', 'Merrni edhe {signupCoins} monedha kur hapni llogari, dhe {reviewCoins} për një vlerësim të miratuar të një dhurate që e keni porositur ({photoReviewCoins} me foto).') WHERE \"AnswerSq\" LIKE '%Merrni edhe 20 monedha kur hapni llogari dhe 30 për çdo vlerësim të miratuar.%';");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ReviewPhotos");

            migrationBuilder.DropColumn(
                name: "CoinsForPhotoReview",
                table: "ShopSettings");

            migrationBuilder.DropColumn(
                name: "CoinsAmount",
                table: "Reviews");
        }
    }
}
