namespace Dekora.Api.DTOs;

// VisitorCount comes from the real (lightweight) page-visit ping — see AnalyticsController's
// RecordVisit. OrderCount/LoggedInCustomerCount are computed live from Orders on every read
// rather than trusted from a stored column, so they're never stale.
public record DailyMetricDto(DateOnly Date, int VisitorCount, int OrderCount, int LoggedInCustomerCount);

public record DailySalesDto(DateOnly Date, int OrderCount, decimal Revenue);

public record CategorySalesDto(string Category, int OrderCount, decimal Revenue);

public record TopProductDto(Guid ProductId, string ProductName, int QuantitySold, decimal Revenue);

public record AnalyticsOverviewDto(
    int TotalOrders,
    decimal TotalRevenue,
    int TotalCustomers,
    int PendingOrders,
    decimal AverageOrderValue,
    decimal SalesToday,
    int VisitorsToday);

// Where orders come from in the chosen range. Website = placed on the site; ByHand = entered by
// the owner (Instagram DMs, phone). Cancelled orders are counted apart and left out of revenue.
// AddonOrders/AddonRevenue = orders that included an add-on product, and what the add-ons brought.
public record ChannelSplitDto(
    int WebsiteOrders,
    decimal WebsiteRevenue,
    int ByHandOrders,
    decimal ByHandRevenue,
    int CancelledOrders,
    int InstagramTaps,
    int AddonOrders,
    decimal AddonRevenue);

public record SizeShareDto(string Size, int Count);
public record OrderQualityPeriodDto(
    int Orders, decimal Revenue, decimal AverageOrder, double ItemsPerOrder, double AddonSharePercent,
    int Visits, double OrdersPer100Visits, int Cancelled, int Refused, IReadOnlyList<SizeShareDto> Sizes);
public record OrderQualityDto(int Days, OrderQualityPeriodDto Current, OrderQualityPeriodDto Previous);
