using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class BoxLook : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BoxLook",
                table: "Products",
                type: "text",
                nullable: true);

            // The heart with Raffaello already says what's in each size ("5 рози, 9 рафаело"), so its drawing
            // is there from the start. Once only, and only while its sizes still say exactly that.
            migrationBuilder.Sql("""
                UPDATE "Products" p SET "BoxLook" = '{"shape":"heart","sweet":"raffaello","pattern":"half","flip":false,"box":"#1d1b1b","tone":null,"sizes":[{"name":"Мала","r":5,"s":9,"cells":null},{"name":"Средна","r":7,"s":12,"cells":null},{"name":"Голема","r":9,"s":15,"cells":null}]}'
                WHERE p."Slug" = 'srce-so-raffaello' AND p."SizesEnabled"
                  AND (SELECT count(*) FROM "ProductSizes" s WHERE s."ProductId" = p."Id"
                       AND (s."Name", s."Description") IN (('Мала', '5 рози, 9 рафаело'), ('Средна', '7 рози, 12 рафаело'), ('Голема', '9 рози, 15 рафаело'))) = 3;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BoxLook",
                table: "Products");
        }
    }
}
