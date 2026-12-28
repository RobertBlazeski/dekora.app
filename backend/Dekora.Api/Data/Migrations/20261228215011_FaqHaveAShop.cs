using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <summary>
    /// Adds the FAQ question "Имате ли продавница?" after the existing ones. Only adds a row, and
    /// only when it isn't there yet; the owner can still edit or move it in the admin.
    /// </summary>
    public partial class FaqHaveAShop : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                INSERT INTO "FaqEntries" ("Id", "Question", "QuestionEn", "QuestionSq", "Answer", "AnswerEn", "AnswerSq", "SortOrder")
                SELECT gen_random_uuid(),
                       'Имате ли продавница?',
                       'Do you have a shop?',
                       'A keni dyqan?',
                       'Немаме продавница. Нарачките во Тетово ви ги предаваме лично, по договор, а декорациите ги поставуваме на самиот настан.',
                       'We don''t have a shop. In Tetovo we hand your order over in person, at a time and place we agree on, and we set up decorations at the event itself.',
                       'Nuk kemi dyqan. Porositë në Tetovë jua dorëzojmë personalisht, me marrëveshje, ndërsa dekorimet i vendosim në vetë eventin.',
                       COALESCE((SELECT MAX("SortOrder") FROM "FaqEntries"), -1) + 1
                WHERE NOT EXISTS (SELECT 1 FROM "FaqEntries" WHERE "Question" = 'Имате ли продавница?');
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""DELETE FROM "FaqEntries" WHERE "Question" = 'Имате ли продавница?';""");
        }
    }
}
