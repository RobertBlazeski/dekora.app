export interface BagRules { freeOver: number | null; fee: number; coinsPer100: number; coinValue: number; coinsMin: number }
export interface BagPlan {
  products: number;
  fee: number;
  coinsOff: number;
  total: number;
  /** Coins this order earns, and how many ден they are worth. */
  earn: number;
  earnWorth: number;
  /** Coins that pay for one delivery, and how many of them this order alone brings (0…1). */
  coinsForDelivery: number;
  deliveryShare: number;
  /** ден missing to free delivery; null when there is no such rule or it's already free. */
  left: number | null;
}

/** The bag's sums, the same way the API counts them (OrdersController): said before checkout, no surprises after. */
export function bagPlan(products: number, rules: BagRules, opts: { pickup?: boolean; coins?: number } = {}): BagPlan {
  const free = !!opts.pickup || (rules.freeOver !== null && products >= rules.freeOver);
  const fee = free || products === 0 ? 0 : rules.fee;
  const spend = (opts.coins ?? 0) >= rules.coinsMin ? opts.coins! : 0;
  const coinsOff = Math.min(products + fee, spend * rules.coinValue);
  let total = products + fee - coinsOff;
  if (coinsOff > 0) total = Math.round(total / 100) * 100;
  const earn = Math.round((products * rules.coinsPer100) / 100);
  const coinsForDelivery = rules.coinValue > 0 ? Math.ceil(rules.fee / rules.coinValue) : 0;
  return {
    products, fee, coinsOff, total, earn, earnWorth: Math.floor(earn * rules.coinValue), coinsForDelivery,
    deliveryShare: coinsForDelivery ? Math.min(1, earn / coinsForDelivery) : 0,
    left: !free && rules.freeOver !== null && !opts.pickup ? Math.ceil(rules.freeOver - products) : null,
  };
}
