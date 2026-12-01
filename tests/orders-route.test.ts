import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { NextRequest } from "next/server";
import { POST } from "../src/app/api/orders/route";

const validOrder = {
  requestId: "49e43369-9b3c-4d8d-b699-d3eb7ecbdbbc",
  branch: "devoto",
  deliveryDate: "2026-10-20",
  fulfillmentMode: "pickup",
  paymentOption: "deposit",
  customer: { name: "María Pérez", phone: "(011) 15-2345-6789", email: "Maria@EXAMPLE.COM", locality: "Villa Devoto", province: "Ciudad Autónoma de Buenos Aires" },
  items: [{ flavorId: "natta", sizeId: "chica", quantity: 1 }],
  couponCode: "NATTA10",
};

const originalFetch = globalThis.fetch;
const originalApiUrl = process.env.COBOTS_API_URL;
const originalApiKey = process.env.COBOTS_STOREFRONT_API_KEY;
let forwarded: { url: string; body: typeof validOrder & { notes?: string } }[] = [];

beforeEach(() => {
  forwarded = [];
  process.env.COBOTS_API_URL = "https://cobots.example.test";
  process.env.COBOTS_STOREFRONT_API_KEY = "test-storefront-key";
  globalThis.fetch = async (url, init) => {
    forwarded.push({ url: String(url), body: JSON.parse(String(init?.body)) });
    return Response.json({ orderId: "test-order", publicReceiptCode: "NATTA-TEST" });
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiUrl === undefined) delete process.env.COBOTS_API_URL;
  else process.env.COBOTS_API_URL = originalApiUrl;
  if (originalApiKey === undefined) delete process.env.COBOTS_STOREFRONT_API_KEY;
  else process.env.COBOTS_STOREFRONT_API_KEY = originalApiKey;
});

function post(body: unknown) {
  return POST(new NextRequest("http://localhost/api/orders", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

test("rejects invalid contact details before calling Cobots, even if browser checks are bypassed", async () => {
  const response = await post({ ...validOrder, customer: { name: "123", phone: "hola", email: "a@b" } });
  assert.equal(response.status, 400);
  const result = await response.json();
  assert.deepEqual(Object.keys(result.fieldErrors), ["name", "phone", "email", "locality", "province"]);
  assert.equal(result.error, result.fieldErrors.name);
  assert.equal(forwarded.length, 0);
});

test("rejects delivery without an address and overly long notes before reserving stock", async () => {
  const response = await post({ ...validOrder, branch: "nordelta", fulfillmentMode: "delivery", notes: "a".repeat(1001) });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys((await response.json()).fieldErrors), ["address", "notes"]);
  assert.equal(forwarded.length, 0);
});

test("rejects malformed bodies and unknown fulfillment modes without forwarding", async () => {
  for (const body of [null, [], "bad", {}, { ...validOrder, fulfillmentMode: "other" }, { ...validOrder, customer: null }]) {
    assert.equal((await post(body)).status, 400);
  }
  const malformed = await POST(new NextRequest("http://localhost/api/orders", { method: "POST", body: "{" }));
  assert.equal(malformed.status, 400);
  assert.equal(forwarded.length, 0);
});

test("forwards normalized contact details while preserving the cart, coupon and request ID", async () => {
  const response = await post(validOrder);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { orderId: "test-order", publicReceiptCode: "NATTA-TEST" });
  assert.equal(forwarded.length, 1);
  assert.equal(forwarded[0].url, "https://cobots.example.test/api/storefront/natta/orders");
  assert.deepEqual(forwarded[0].body, {
    ...validOrder,
    paymentOption: "full",
    customer: { name: "María Pérez", phone: "+5491123456789", email: "Maria@example.com", locality: "Villa Devoto", province: "Ciudad Autónoma de Buenos Aires" },
  });
});

test("accepts a complete delivery address and generates missing request IDs", async () => {
  const response = await post({
    ...validOrder, branch: "nordelta", requestId: undefined, fulfillmentMode: "delivery",
    customer: { ...validOrder.customer, address: "  Av. San Martín 1234  " }, notes: "  Timbre 2  ",
  });
  assert.equal(response.status, 200);
  assert.match(forwarded[0].body.requestId, /^[\da-f-]{36}$/i);
  assert.equal((forwarded[0].body.customer as Record<string, string>).address, "Av. San Martín 1234");
  assert.equal(forwarded[0].body.notes, "Timbre 2");
});


test("Devoto rejects delivery before forwarding, and always charges pickup in full", async () => {
  assert.equal((await post({ ...validOrder, fulfillmentMode: "delivery", customer: { ...validOrder.customer, address: "Calle 1234" } })).status, 400);
  assert.equal(forwarded.length, 0);
  assert.equal((await post(validOrder)).status, 200);
  assert.equal(forwarded[0].body.paymentOption, "full");
});

test("Nordelta preserves deposit for pickup and charges delivery in full", async () => {
  assert.equal((await post({ ...validOrder, branch: "nordelta" })).status, 200);
  assert.equal(forwarded[0].body.paymentOption, "deposit");
  assert.equal((await post({ ...validOrder, branch: "nordelta", fulfillmentMode: "delivery", customer: { ...validOrder.customer, address: "Calle 1234" } })).status, 200);
  assert.equal(forwarded[1].body.paymentOption, "full");
});

test("pickup cannot omit the buyer location, even when the browser is bypassed", async () => {
  const response = await post({ ...validOrder, customer: { ...validOrder.customer, locality: undefined, province: undefined } });
  assert.equal(response.status, 400);
  assert.deepEqual(Object.keys((await response.json()).fieldErrors), ["locality", "province"]);
  assert.equal(forwarded.length, 0);
});

test("forwards the quoted promotion total without a coupon and preserves price conflicts", async () => {
  const order = {
    branch: "nordelta",
    deliveryDate: validOrder.deliveryDate,
    fulfillmentMode: "pickup",
    paymentOption: "deposit",
    customer: validOrder.customer,
    requestId: validOrder.requestId,
    expectedSubtotal: 28000,
    items: ["argenta", "blanca", "natta"].map((flavorId) => ({ flavorId, sizeId: "latta", quantity: 1 })),
  };
  const priceConflict = { error: "El precio cambió. Revisá el total actualizado antes de confirmar." };
  const recordRequest = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    await recordRequest(url, init);
    return Response.json(priceConflict, { status: 409 });
  };

  const response = await post(order);

  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), priceConflict);
  assert.equal(forwarded.length, 1);
  assert.deepEqual(forwarded[0].body, {
    ...order,
    customer: { ...order.customer, name: "María Pérez", phone: "+5491123456789", email: "Maria@example.com" },
  });
});
