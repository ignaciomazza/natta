import type { AppliedOrderPromotion } from "@/lib/order-quote";

export function CouponSavings({
  code,
  discountArs,
  promotionDiscountArs = 0,
  appliedPromotions,
  originalSubtotalArs,
  formatMoney,
}: {
  code: string | null;
  discountArs: number;
  promotionDiscountArs?: number;
  appliedPromotions?: AppliedOrderPromotion[];
  originalSubtotalArs: number;
  formatMoney: (amount: number) => string;
}) {
  if (discountArs <= 0) return null;
  const promotionSavings = Math.min(promotionDiscountArs, discountArs);
  const otherSavings = Math.round((discountArs - promotionSavings) * 100) / 100;
  const promotionNames = appliedPromotions?.map((promotion) => promotion.name).filter(Boolean).join(" · ");

  return (
    <>
      <div className="flex justify-between gap-4 text-[var(--chocolate)]/65">
        <span>{code && !promotionSavings ? "Antes del cupón" : "Antes de descuentos"}</span>
        <span className="font-mono">{formatMoney(originalSubtotalArs)}</span>
      </div>
      {promotionSavings > 0 ? (
        <div className="flex justify-between gap-4 text-[var(--sage)]">
          <span className="min-w-0 break-words">{promotionNames || "Promoción"}</span>
          <strong className="shrink-0 font-mono">−{formatMoney(promotionSavings)}</strong>
        </div>
      ) : null}
      {otherSavings > 0 ? (
        <div className="flex justify-between gap-4 text-[var(--sage)]">
          <span className="min-w-0 break-words">{code ? <>Cupón <strong className="font-semibold">{code}</strong></> : "Descuento"}</span>
          <strong className="shrink-0 font-mono">−{formatMoney(otherSavings)}</strong>
        </div>
      ) : null}
    </>
  );
}
