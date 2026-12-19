export interface DailyMetric {
  date: string;
  visitorCount: number;
  orderCount: number;
  loggedInCustomerCount: number;
}

export interface DailySales {
  date: string;
  orderCount: number;
  revenue: number;
}

export interface CategorySales {
  category: string;
  orderCount: number;
  revenue: number;
}

export interface TopProduct {
  productId: string;
  productName: string;
  quantitySold: number;
  revenue: number;
}

export interface AnalyticsOverview {
  totalOrders: number;
  totalRevenue: number;
  totalCustomers: number;
  pendingOrders: number;
  averageOrderValue: number;
  salesToday: number;
  visitorsToday: number;
}

/** Where orders came from in the range (GET /analytics/channels). Cancelled are left out of revenue. */
export interface ChannelSplit {
  websiteOrders: number;
  websiteRevenue: number;
  /** Entered by the owner: Instagram DMs, phone. */
  byHandOrders: number;
  byHandRevenue: number;
  cancelledOrders: number;
  /** "Message us on Instagram" taps on product pages: enquiries, not orders. */
  instagramTaps: number;
  /** Orders that included a gift add-on, and what the add-ons brought in. */
  addonOrders: number;
  addonRevenue: number;
}
