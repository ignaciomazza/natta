import type { BranchSlug } from "./branches";

export type OrderQuoteItem = {
  flavorId: string;
  sizeId: string;
  quantity: number;
};

export type OrderQuoteInput = {
  branch: BranchSlug;
  deliveryDate: string;
  couponCode?: string;
  items: OrderQuoteItem[];
};

export type AppliedOrderPromotion = { name: string; discount: number; code?: string | null };

export type OrderQuote = {
  couponCode: string | null;
  discountArs: number;
  promotionDiscountArs: number;
  appliedPromotions: AppliedOrderPromotion[];
  originalSubtotalArs: number;
  totalArs: number;
  items: Array<OrderQuoteItem & { unitPriceArs: number; subtotalArs: number }>;
};

export class OrderQuoteError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

function isAmount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function isQuoteItem(value: unknown): value is OrderQuote["items"][number] {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return typeof item.flavorId === "string" &&
    typeof item.sizeId === "string" &&
    typeof item.quantity === "number" && Number.isInteger(item.quantity) && item.quantity > 0 &&
    isAmount(item.unitPriceArs) && isAmount(item.subtotalArs);
}

function isPromotion(value: unknown): value is AppliedOrderPromotion {
  if (!value || typeof value !== "object") return false;
  const promotion = value as Record<string, unknown>;
  return typeof promotion.name === "string" && isAmount(promotion.discount) &&
    (promotion.code == null || typeof promotion.code === "string");
}

export async function fetchOrderQuote(input: OrderQuoteInput, signal: AbortSignal): Promise<OrderQuote> {
  const response = await fetch("/api/coupons", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    signal,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = typeof payload?.error === "string" && payload.error
      ? payload.error
      : "No pudimos cotizar tu pedido. Intentá nuevamente.";
    throw new OrderQuoteError(message, response.status);
  }
  if ((typeof payload?.couponCode !== "string" && payload?.couponCode !== null) ||
      !isAmount(payload.discountArs) || !isAmount(payload.originalSubtotalArs) || !isAmount(payload.totalArs) ||
      !Array.isArray(payload.items) || !payload.items.length || !payload.items.every(isQuoteItem)) {
    throw new Error("No pudimos confirmar el total. Intentá nuevamente.");
  }

  return {
    couponCode: payload.couponCode,
    discountArs: payload.discountArs,
    promotionDiscountArs: isAmount(payload.promotionDiscountArs)
      ? payload.promotionDiscountArs
      : payload.couponCode ? 0 : payload.discountArs,
    appliedPromotions: Array.isArray(payload.appliedPromotions) ? payload.appliedPromotions.filter(isPromotion) : [],
    originalSubtotalArs: payload.originalSubtotalArs,
    totalArs: payload.totalArs,
    items: payload.items,
  };
}
