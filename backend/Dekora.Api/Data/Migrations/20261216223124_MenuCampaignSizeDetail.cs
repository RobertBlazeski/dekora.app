using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dekora.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class MenuCampaignSizeDetail : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SelectedSizeDetail",
                table: "OrderItems",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignColor",
                table: "HomepageContent",
                type: "text",
                nullable: false,
                defaultValue: "burgundy");

            migrationBuilder.AddColumn<string>(
                name: "CampaignCtaLabel",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignCtaLabelEn",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignCtaLabelSq",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CampaignEnabled",
                table: "HomepageContent",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "CampaignEndsAt",
                table: "HomepageContent",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignEyebrow",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignEyebrowEn",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignEyebrowSq",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignLink",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateTimeOffset>(
                name: "CampaignStartsAt",
                table: "HomepageContent",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignText",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignTextEn",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignTextSq",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignTitle",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignTitleEn",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CampaignTitleSq",
                table: "HomepageContent",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "IsFeatured",
                table: "Categories",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "ShowInMenu",
                table: "Categories",
                type: "boolean",
                nullable: false,
                defaultValue: true);

            // The Valentine's category was featured in code until now; keep it that way.
            migrationBuilder.Sql("""
                UPDATE "Categories" SET "IsFeatured" = TRUE
                WHERE "Id" = (SELECT "Id" FROM "Categories"
                              WHERE "Name" ILIKE '%вљубен%' OR "NameEn" ILIKE '%valentin%' OR "NameSq" ILIKE '%valentin%'
                              ORDER BY "SortOrder" LIMIT 1);
                """);

            // The countdown section was fixed Valentine's text until now; carry it over as editable content.
            migrationBuilder.Sql("""
                UPDATE "HomepageContent" SET
                  "CampaignEnabled" = TRUE,
                  "CampaignEyebrow" = 'Ден на вљубените · нарачајте рано',
                  "CampaignEyebrowEn" = 'Valentine''s · order early',
                  "CampaignEyebrowSq" = 'Shën Valentini · porositni herët',
                  "CampaignTitle" = 'Колку порано нарачате, толку *помирен* е 14 февруари.',
                  "CampaignTitleEn" = 'The earlier you order, the *calmer* 14 February is.',
                  "CampaignTitleSq" = 'Sa më herët të porositni, aq më *i qetë* është 14 shkurti.',
                  "CampaignText" = 'Испраќаме со ELS Kargo за 3–7 дена. Последниот ден за достава дома пред Денот на вљубените е петок, 12 февруари, затоа нарачајте навреме.',
                  "CampaignTextEn" = 'We ship with ELS Kargo in 3–7 days. The last home-delivery day before Valentine''s is Friday 12 February, so order early.',
                  "CampaignTextSq" = 'Dërgojmë me ELS Kargo për 3–7 ditë. Dita e fundit e dërgesës në shtëpi para Shën Valentinit është e premte, 12 shkurt, prandaj porositni herët.',
                  "CampaignCtaLabel" = 'Подароци за вљубените',
                  "CampaignCtaLabelEn" = 'Shop Valentine''s',
                  "CampaignCtaLabelSq" = 'Dhurata për Shën Valentinin',
                  "CampaignLink" = COALESCE((SELECT '/shop?category=' || "Name" FROM "Categories" WHERE "IsFeatured" LIMIT 1), '/shop'),
                  "CampaignStartsAt" = '2026-12-01 00:00:00+01',
                  "CampaignEndsAt" = '2027-02-12 00:00:00+01',
                  "CampaignColor" = 'burgundy';
                """);

            // Orders placed before sizes were snapshotted with their description: fill it in from the product.
            migrationBuilder.Sql("""
                UPDATE "OrderItems" oi SET "SelectedSizeDetail" = NULLIF(TRIM(ps."Description"), '')
                FROM "ProductSizes" ps
                WHERE ps."ProductId" = oi."ProductId" AND ps."Name" = oi."SelectedSize" AND oi."SelectedSizeDetail" IS NULL;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SelectedSizeDetail",
                table: "OrderItems");

            migrationBuilder.DropColumn(
                name: "CampaignColor",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignCtaLabel",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignCtaLabelEn",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignCtaLabelSq",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignEnabled",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignEndsAt",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignEyebrow",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignEyebrowEn",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignEyebrowSq",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignLink",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignStartsAt",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignText",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignTextEn",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignTextSq",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignTitle",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignTitleEn",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "CampaignTitleSq",
                table: "HomepageContent");

            migrationBuilder.DropColumn(
                name: "IsFeatured",
                table: "Categories");

            migrationBuilder.DropColumn(
                name: "ShowInMenu",
                table: "Categories");
        }
    }
}
