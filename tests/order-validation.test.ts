import assert from "node:assert/strict";
import { test } from "node:test";
import {
  isValidContactEmail,
  normalizeContactPhone,
  ORDER_FIELD_LIMITS,
  validateOrderContact,
} from "../src/lib/order-validation";

const customer = {
  name: "María Pérez",
  phone: "11 2345-6789",
  email: "maria@example.com",
  address: "Av. San Martín 1234, 2° A",
  locality: "Villa Devoto", province: "Ciudad Autónoma de Buenos Aires",
};

test("accepts Argentine area codes, local mobile prefixes and international formats", () => {
  const cases = [
    ["11 2345-6789", "+541123456789"],
    ["011 2345 6789", "+541123456789"],
    ["(011) 15-2345-6789", "+5491123456789"],
    ["0351 15 2345678", "+5493512345678"],
    ["351 2345678", "+543512345678"],
    ["+54 9 11 2345-6789", "+5491123456789"],
    ["5491123456789", "+5491123456789"],
    ["541123456789", "+541123456789"],
    ["0054 9 11 2345 6789", "+5491123456789"],
    ["+1 (213) 373-4253", "+12133734253"],
    ["+34 612 345 678", "+34612345678"],
  ];
  for (const [input, expected] of cases) {
    assert.equal(normalizeContactPhone(input), expected, input);
    assert.equal(normalizeContactPhone(expected), expected, "normalization stays stable");
  }
});

test("rejects incomplete, impossible and obviously mistyped phone numbers without repairing them", () => {
  for (const phone of [
    "", "123", "23456789", "1234567890", "0000000000", "1111111111", "+54 9 11 1111 1111",
    "hola", "llamar al 1123456789", "11 abc 23456789", "11 2345 6789 ext 1",
    "++54 11 23456789", "+0054 11 23456789", "+999 1234567890", "11/23456789",
    "11 2345\n6789", "11 2345😃6789", "1".repeat(41),
  ]) {
    assert.equal(normalizeContactPhone(phone), null, phone);
  }
});

test("accepts common email aliases and domains", () => {
  for (const email of ["maria@example.com", "maria.perez+pedido@example.com.ar", "o'connor@sub.example.com", "M.Perez@EXAMPLE.COM"]) {
    assert.equal(isValidContactEmail(email), true, email);
  }
});

test("rejects broken email domains, repeated dots, spaces and oversized addresses", () => {
  for (const email of [
    "", "maria", "maria@", "@example.com", "maria@example", "maria@@example.com",
    ".maria@example.com", "maria.@example.com", "maria..perez@example.com", "maria@-example.com",
    "maria@example-.com", "maria@example..com", "maria@exam_ple.com", "maria@example.c",
    "maria perez@example.com", "maria@example.com\n", "maria@<example>.com", "maria@.com",
    `${"m".repeat(65)}@example.com`, `maria@${"a".repeat(64)}.com`, `${"m".repeat(64)}@${"a".repeat(52)}.com`,
  ]) {
    assert.equal(isValidContactEmail(email), false, email);
  }
});

test("normalizes harmless whitespace and phone formatting, preserving email local-part case", () => {
  const result = validateOrderContact({
    locality: "  Villa   Devoto  ", province: "Ciudad Autónoma de Buenos Aires",
    name: "  María   Pérez  ", phone: " (011) 15-2345-6789 ",
    email: "  Maria+pedido@EXAMPLE.COM  ", address: " Av.  San Martín 1234 ",
  }, "delivery", "  Tocar timbre\nSegundo piso.  ");
  assert.equal(result.success, true);
  if (!result.success) return;
  assert.deepEqual(result.customer, {
    name: "María Pérez", phone: "+5491123456789", email: "Maria+pedido@example.com", address: "Av. San Martín 1234",
    locality: "Villa Devoto", province: "Ciudad Autónoma de Buenos Aires",
  });
  assert.equal(result.notes, "Tocar timbre\nSegundo piso.");
});

test("requires contact details with useful field-specific errors", () => {
  for (const input of [null, [], "bad", {}, { name: 123, phone: {}, email: [] }]) {
    const result = validateOrderContact(input, "pickup");
    assert.equal(result.success, false);
    assert.deepEqual(Object.keys(result.fieldErrors), ["name", "phone", "email", "locality", "province"]);
  }
});

test("accepts short, accented, apostrophized and hyphenated names", () => {
  for (const name of ["Li", "José María", "D’Angelo", "O'Connor", "Anne-Marie", "M. Pérez", "Jose\u0301"]) {
    assert.equal(validateOrderContact({ ...customer, name }, "pickup").success, true, name);
  }
});

test("rejects numeric, punctuation-only and excessively long names", () => {
  for (const name of [" ", "A", "12345", "María123", "---", "😃😃", "Ma\nria", "a".repeat(ORDER_FIELD_LIMITS.name + 1)]) {
    assert.ok(validateOrderContact({ ...customer, name }, "pickup").fieldErrors.name, name);
  }
});

test("requires street and number for delivery, and drops stale addresses for pickup", () => {
  for (const address of ["", " ", "Devoto", "12345", "Casa", "Av. San Martín", "Calle\n1234", "a".repeat(181)]) {
    assert.ok(validateOrderContact({ ...customer, address }, "delivery").fieldErrors.address, address);
  }
  for (const address of ["Av. San Martín 1234", "Ruta 8 km 52", "Calle 25 de Mayo 123", "Barrio Los Robles, lote 20"]) {
    assert.equal(validateOrderContact({ ...customer, address }, "delivery").success, true, address);
  }
  const pickup = validateOrderContact({ ...customer, address: "" }, "pickup");
  assert.equal(pickup.success, true);
  const staleAddress = validateOrderContact(customer, "pickup");
  assert.equal(staleAddress.success && staleAddress.customer.address, "");
});

test("accepts field length boundaries and rejects oversized or non-text notes", () => {
  assert.equal(validateOrderContact({ ...customer, name: "a".repeat(90), address: `Calle 123 ${"a".repeat(170)}` }, "delivery", "a".repeat(1000)).success, true);
  for (const notes of ["a".repeat(1001), 123, null, {}]) {
    assert.ok(validateOrderContact(customer, "pickup", notes).fieldErrors.notes);
  }
});


test("requires the buyer locality and province for both pickup and delivery", () => {
  for (const mode of ["pickup", "delivery"] as const) {
    for (const locality of [undefined, "", "123", "a", "<script>", "Villa\nDevoto", "a".repeat(101)]) {
      assert.ok(validateOrderContact({ ...customer, locality }, mode).fieldErrors.locality);
    }
    for (const province of [undefined, "", "CABA", "Inventada"]) {
      assert.ok(validateOrderContact({ ...customer, province }, mode).fieldErrors.province);
    }
    for (const locality of ["Villa Devoto", "9 de Julio", "Presidencia Roque Sáenz Peña", "Dique Luján"]) {
      assert.equal(validateOrderContact({ ...customer, locality }, mode).success, true);
    }
  }
});
