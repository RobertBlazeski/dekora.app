// Single source of truth for the owner nav (prototype shell): sidebar on computers, bottom tabs
// on phones. `short` is the bottom-tab label.
export interface NavLink {
  path: string;
  label: string;
  short: string;
  icon: 'home' | 'orders' | 'decor' | 'products' | 'shop' | 'people' | 'settings';
  /** Extra URL prefixes that should light this item (e.g. reviews under People). */
  also?: string[];
  /** Lowest team access that sees it: orders < products < everything. */
  need?: 'orders' | 'products';
}

const RANK = { orders: 0, products: 1, everything: 2 } as const;
export function canSee(access: 'everything' | 'products' | 'orders', need: 'orders' | 'products' | 'everything' = 'everything'): boolean {
  return RANK[access] >= RANK[need];
}

export const NAV_LINKS: NavLink[] = [
  { path: '/overview', label: 'Overview', short: 'Home', icon: 'home', also: ['/analytics'], need: 'orders' },
  { path: '/orders', label: 'Orders', short: 'Orders', icon: 'orders', need: 'orders' },
  { path: '/decorations', label: 'Decorations', short: 'Decor', icon: 'decor', need: 'orders' },
  { path: '/products', label: 'Products', short: 'Products', icon: 'products', need: 'products' },
  { path: '/homepage', label: 'Storefront', short: 'Shop', icon: 'shop', also: ['/sets'] },
  { path: '/customers', label: 'Customers & reviews', short: 'People', icon: 'people', also: ['/reviews'] },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: 'settings', also: ['/notifications', '/faq'] },
];

export const NAV_ICON_PATHS: Record<NavLink['icon'], string> = {
  home: 'M3 12l9-8 9 8M5 10v10h14V10',
  orders: 'M4 6h16l-1.5 12h-13zM9 6V4h6v2',
  decor: 'M12 3a4 4 0 0 1 4 4c0 2.6-2.4 4.6-4 5.5C10.4 11.6 8 9.6 8 7a4 4 0 0 1 4-4zM12 12.5c-.6 2 .9 3 0 4.5s-1.2 2.4 0 4',
  products: 'M4 7l8-4 8 4-8 4zM4 7v10l8 4 8-4V7',
  shop: 'M3 9l2-5h14l2 5M4 9v11h16V9M9 20v-6h6v6',
  people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c.8-3.4 3.4-5.2 6.5-5.2s5.7 1.8 6.5 5.2M16.5 11.5a3 3 0 1 0-.9-5.9M18 14.8c2 .5 3.2 2.2 3.6 5.2',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
};
