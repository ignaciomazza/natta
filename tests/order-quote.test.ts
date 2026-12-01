import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchOrderQuote, type OrderQuoteInput } from "../src/lib/order-quote";

test("quotes an automatic 3×2 without a coupon and accepts a free unit on a separate line", async (t) => {
  const input: OrderQuoteInput = {
    branch: "nordelta",
    deliveryDate: "2026-12-06",
    items: [{ flavorId: "argenta", sizeId: "latta", quantity: 3 }],
  };
  const items = [
    { flavorId: "argenta", sizeId: "latta", quantity: 2, unitPriceArs: 14000, subtotalArs: 28000 },
    { flavorId: "argenta", sizeId: "latta", quantity: 1, unitPriceArs: 0, subtotalArs: 0 },
  ];
  const appliedPromotions = [{ name: "3×2 Lattas", discount: 14000, code: null }];
  const signal = new AbortController().signal;
  const fetchMock = t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    assert.equal(url, "/api/coupons");
    assert.equal(options.method, "POST");
    assert.equal(options.signal, signal);
    assert.deepEqual(JSON.parse(String(options.body)), input);
    return Response.json({
      couponCode: null,
      couponDiscountArs: 0,
      discountArs: 14000,
      promotionDiscountArs: 14000,
      originalSubtotalArs: 42000,
      totalArs: 28000,
      appliedPromotions,
      items,
    });
  });

  const quote = await fetchOrderQuote(input, signal);

  assert.equal(fetchMock.mock.callCount(), 1);
  assert.equal(quote.couponCode, null);
  assert.equal(quote.originalSubtotalArs, 42000);
  assert.equal(quote.totalArs, 28000);
  assert.equal(quote.promotionDiscountArs, 14000);
  assert.deepEqual(quote.appliedPromotions, appliedPromotions);
  assert.deepEqual(quote.items, items);
});
