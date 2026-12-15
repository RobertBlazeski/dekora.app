export interface CustomerListItem {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  points: number;
  createdAt: string;
  orderCount: number;
  totalSpent: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  createdAt: string;
  status: string;
  total: number;
  firstItemName: string;
  itemCount: number;
  pointsEarned: number;
  pointsSpent: number;
}

export interface CoinAdjustment {
  id: string;
  amount: number;
  reason: string;
  adminName: string;
  createdAt: string;
}

export interface CustomerDetail extends CustomerListItem {
  orders: CustomerOrder[];
  coinHistory: CoinAdjustment[];
  /** Coins from orders not delivered yet. */
  pendingCoins: number;
}
