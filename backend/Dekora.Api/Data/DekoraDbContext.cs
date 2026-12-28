using Dekora.Api.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace Dekora.Api.Data;

public class DekoraDbContext(DbContextOptions<DekoraDbContext> options)
    : IdentityDbContext<ApplicationUser, IdentityRole<Guid>, Guid>(options)
{
    public DbSet<Product> Products => Set<Product>();
    public DbSet<ProductImage> ProductImages => Set<ProductImage>();
    public DbSet<ProductSize> ProductSizes => Set<ProductSize>();
    public DbSet<ProductColorGroup> ProductColorGroups => Set<ProductColorGroup>();
    public DbSet<ProductColor> ProductColors => Set<ProductColor>();
    public DbSet<ProductExtra> ProductExtras => Set<ProductExtra>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<ReviewPhoto> ReviewPhotos => Set<ReviewPhoto>();
    public DbSet<DailyMetric> DailyMetrics => Set<DailyMetric>();
    public DbSet<SuggestionStat> SuggestionStats => Set<SuggestionStat>();
    public DbSet<GiftSet> GiftSets => Set<GiftSet>();
    public DbSet<OccasionReminder> OccasionReminders => Set<OccasionReminder>();
    public DbSet<NotificationSettings> NotificationSettings => Set<NotificationSettings>();
    public DbSet<HomepageContent> HomepageContent => Set<HomepageContent>();
    public DbSet<SavedColor> SavedColors => Set<SavedColor>();
    public DbSet<FaqEntry> FaqEntries => Set<FaqEntry>();
    public DbSet<ContactInfo> ContactInfo => Set<ContactInfo>();
    public DbSet<Category> Categories => Set<Category>();
    public DbSet<DeliveryCity> DeliveryCities => Set<DeliveryCity>();
    public DbSet<BackInStockRequest> BackInStockRequests => Set<BackInStockRequest>();
    public DbSet<ShopSettings> ShopSettings => Set<ShopSettings>();
    public DbSet<DmLead> DmLeads => Set<DmLead>();
    public DbSet<LegalPage> LegalPages => Set<LegalPage>();
    public DbSet<CoinAdjustment> CoinAdjustments => Set<CoinAdjustment>();
    public DbSet<StoredImage> StoredImages => Set<StoredImage>();
    public DbSet<DecorItem> DecorItems => Set<DecorItem>();
    public DbSet<DecorRequest> DecorRequests => Set<DecorRequest>();
    public DbSet<DecorSettings> DecorSettings => Set<DecorSettings>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<DecorRequest>(e =>
        {
            e.HasIndex(r => r.Reference).IsUnique();
            e.HasIndex(r => r.EventDate);
            e.Property(r => r.Reference).HasMaxLength(20);
            e.Property(r => r.Status).HasMaxLength(20);
            e.Property(r => r.QuotedPrice).HasPrecision(10, 2);
            e.Property(r => r.ContactVia).HasMaxLength(10).HasDefaultValue("phone");
            e.Property(r => r.Instagram).HasMaxLength(40);
            e.Property(r => r.Source).HasMaxLength(12).HasDefaultValue("designer");
        });
        builder.Entity<DecorItem>(e =>
        {
            e.HasIndex(i => i.Slug).IsUnique();
            e.Property(i => i.Slug).HasMaxLength(90);
            e.Property(i => i.Title).HasMaxLength(120);
            e.Property(i => i.Occasion).HasMaxLength(12);
            e.Property(i => i.PriceFrom).HasPrecision(10, 2);
        });

        builder.Entity<ApplicationUser>(e =>
        {
            e.Property(u => u.FullName).HasMaxLength(200).IsRequired();
        });

        builder.Entity<LegalPage>(e => e.HasIndex(l => l.Key).IsUnique());
        builder.Entity<CoinAdjustment>(e => e.HasIndex(c => c.CustomerId));
        builder.Entity<StoredImage>(e => { e.HasIndex(i => i.FileName).IsUnique(); e.Property(i => i.FileName).HasMaxLength(100); });

        builder.Entity<Product>(e =>
        {
            e.Property(p => p.Name).HasMaxLength(200).IsRequired();
            e.Property(p => p.BasePrice).HasPrecision(18, 2);
            e.Property(p => p.DiscountedPrice).HasPrecision(18, 2);
            e.Property(p => p.CustomSizeUnitPrice).HasPrecision(18, 2);
            e.Property(p => p.CustomSizeBaseFee).HasPrecision(18, 2);

            // List<string> maps as a primitive collection (a real Postgres text[]) by
            // convention — same as Tags — now that Categories is plain strings instead of an
            // enum, so no explicit PrimitiveCollection/HasConversion config is needed here
            // anymore (that was only required to keep the enum-typed version SQL-translatable).

            // uuid[]; existing rows start with no pinned add-ons.
            e.Property(p => p.AddonProductIds).HasDefaultValueSql("'{}'");
            e.Property(p => p.AddonExcludedIds).HasDefaultValueSql("'{}'");

            e.HasIndex(p => p.Slug).IsUnique();
            e.HasMany(p => p.Images).WithOne(i => i.Product!).HasForeignKey(i => i.ProductId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(p => p.Sizes).WithOne(s => s.Product!).HasForeignKey(s => s.ProductId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(p => p.ColorGroups).WithOne(g => g.Product!).HasForeignKey(g => g.ProductId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(p => p.Extras).WithOne(x => x.Product!).HasForeignKey(x => x.ProductId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<ProductColorGroup>(e =>
            e.HasMany(g => g.Colors).WithOne(c => c.ProductColorGroup!).HasForeignKey(c => c.ProductColorGroupId).OnDelete(DeleteBehavior.Cascade));

        builder.Entity<ProductSize>(e =>
        {
            e.Property(s => s.Price).HasPrecision(18, 2);
            e.Property(s => s.DiscountedPrice).HasPrecision(18, 2);
        });
        builder.Entity<ProductExtra>(e => e.Property(x => x.Price).HasPrecision(18, 2));

        builder.Entity<Order>(e =>
        {
            e.HasIndex(o => o.OrderNumber).IsUnique();
            e.Property(o => o.Subtotal).HasPrecision(18, 2);
            e.Property(o => o.DeliveryFee).HasPrecision(18, 2);
            e.Property(o => o.PointsDiscount).HasPrecision(18, 2);
            e.Property(o => o.Total).HasPrecision(18, 2);
            e.Property(o => o.PaymentMethod).HasConversion<string>().HasMaxLength(30);
            e.Property(o => o.Status).HasConversion<string>().HasMaxLength(30);

            // Guest orders keep CustomerId null and are never deleted when a user account is removed.
            e.HasOne(o => o.Customer).WithMany().HasForeignKey(o => o.CustomerId).OnDelete(DeleteBehavior.SetNull);
            e.HasMany(o => o.Items).WithOne(i => i.Order!).HasForeignKey(i => i.OrderId).OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<OrderItem>(e =>
        {
            e.Property(i => i.UnitPrice).HasPrecision(18, 2);
            e.Property(i => i.LineTotal).HasPrecision(18, 2);
            // Matches the defaultValueSql baked into the AddOrderItemExtraCustomTexts migration
            // (needed there so it could backfill existing rows) — kept here too so the model and
            // migration history agree, and `dotnet ef migrations add` doesn't see a phantom diff.
            e.Property(i => i.ExtraCustomTexts).HasDefaultValueSql("'{}'");
        });

        builder.Entity<ReviewPhoto>(e =>
        {
            e.HasOne(p => p.Review).WithMany(r => r.Photos).HasForeignKey(p => p.ReviewId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(p => p.FileName).IsUnique();
            e.Property(p => p.FileName).HasMaxLength(80);
        });
        builder.Entity<Review>(e =>
        {
            e.HasOne(r => r.Product).WithMany(p => p.Reviews).HasForeignKey(r => r.ProductId).OnDelete(DeleteBehavior.Cascade);
            // Nullable: reviews aren't gated on being logged in — see Review.CustomerId.
            e.HasOne(r => r.Customer).WithMany().HasForeignKey(r => r.CustomerId).OnDelete(DeleteBehavior.SetNull);
        });

        builder.Entity<DailyMetric>(e => e.HasIndex(m => m.Date).IsUnique());
        builder.Entity<SuggestionStat>(e => e.HasIndex(m => new { m.Date, m.ProductId }).IsUnique());
        builder.Entity<GiftSet>(e => e.Property(g => g.Name).HasMaxLength(120));
        builder.Entity<OccasionReminder>(e =>
        {
            e.HasIndex(r => r.UnsubscribeToken).IsUnique();
            e.HasIndex(r => new { r.Month, r.Day });
            e.Property(r => r.Email).HasMaxLength(256);
        });

        builder.Entity<HomepageContent>(e =>
            e.HasOne(c => c.FeaturedProduct).WithMany().HasForeignKey(c => c.FeaturedProductId).OnDelete(DeleteBehavior.SetNull));

        builder.Entity<SavedColor>(e => e.HasIndex(c => c.Name).IsUnique());
        builder.Entity<Category>(e =>
        {
            e.HasIndex(c => c.Name).IsUnique();
            e.Property(c => c.Icon).HasMaxLength(40);
        });
        builder.Entity<DeliveryCity>(e => e.HasIndex(c => c.Name).IsUnique());

        // Backs OrdersController.NextOrderNumberAsync — a real DB sequence so concurrent
        // checkouts can never land on the same OrderNumber (see that method's comment).
        builder.HasSequence<int>("order_number_seq").StartsAt(10001);
    }
}
