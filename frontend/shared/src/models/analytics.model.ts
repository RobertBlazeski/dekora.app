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

/** GET /analytics/quality: this period against the one before. Cancelled/refused left out. */
export interface OrderQualityPeriod {
  orders: number;
  revenue: number;
  averageOrder: number;
  itemsPerOrder: number;
  addonSharePercent: number;
  visits: number;
  ordersPer100Visits: number;
  cancelled: number;
  refused: number;
  sizes: { size: string; count: number }[];
}
export interface OrderQuality {
  days: number;
  current: OrderQualityPeriod;
  previous: OrderQualityPeriod;
}

/** The owner's first screen (GET /dashboard/today). Skopje days; cancelled orders are no money. */
export type TodayTask = 'call' | 'arrange' | 'wrap' | 'send' | 'ready' | 'pickup' | 'ontheway';
export interface TodayOrder {
  id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  firstItemName: string | null;
  itemCount: number;
  total: number;
  status: string;
  isTetovo: boolean;
  deliveryMethod: string;
  preferredDate: string | null;
  /** The day the ELS parcel should be handed over (null for Tetovo). */
  sendBy: string | null;
  createdAt: string;
  statusUpdatedAt: string;
  isViewed: boolean;
  task: TodayTask;
}
export interface TodayMoney {
  today: number;
  ordersToday: number;
  yesterday: number;
  week: number;
  lastWeek: number;
  ordersWeek: number;
  visitorsToday: number;
  visitorsWeek: number;
  /** Sales of the last 7 days, oldest first, today last. */
  last7: number[];
}
export interface DashboardToday {
  date: string;
  unviewed: number;
  toCall: number;
  tetovoToArrange: number;
  toWrap: number;
  wrapping: number;
  sendToday: number;
  onTheWay: number;
  onTheWayLong: number;
  readyForPickup: number;
  readyForPickupLong: number;
  decorNew: number;
  soldOut: number;
  reviewsWaiting: number;
  next: TodayOrder[];
  /** Only for the owner. */
  money: TodayMoney | null;
}
