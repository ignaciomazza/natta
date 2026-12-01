import { provinces } from "./provinces";
import { parsePhoneNumberFromString } from "libphonenumber-js/max";

export const ORDER_FIELD_LIMITS = {
  name: 90,
  phone: 40,
  email: 120,
  address: 180,
  locality: 100,
  province: 60,
  notes: 1000,
} as const;

export type OrderCustomer = {
  name: string;
  phone: string;
  email: string;
  address: string;
  locality: string;
  province: string;
};

export type OrderContactField = keyof OrderCustomer | "notes";
export type OrderFieldErrors = Partial<Record<OrderContactField, string>>;

type ContactValidation =
  | { success: true; customer: OrderCustomer; notes: string; fieldErrors: OrderFieldErrors }
  | { success: false; fieldErrors: OrderFieldErrors };

const singleLineControls = /[\p{Cc}\p{Cf}]/u;
const namePattern = /^[\p{L}\p{M}][\p{L}\p{M} .'’ʼ-]*$/u;
const emailLocalPattern = /^[a-zA-Z0-9!#$%&'*+/=?^_`{|}~.-]+$/;
const domainLabelPattern = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;

function readString(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeSingleLine(value: string) {
  return value.normalize("NFC").replace(/ +/g, " ");
}

export function normalizeContactPhone(value: string): string | null {
  const phone = value.trim();
  // Do not strip arbitrary characters: that could turn a mistyped value into a
  // different, valid number. Formatting separators are allowed.
  if (phone.length > ORDER_FIELD_LIMITS.phone || !/^\+?[\d ()-]+$/.test(phone)) {
    return null;
  }

  const digits = phone.replace(/\D/g, "");
  let candidate = phone;
  if (!phone.startsWith("+") && digits.startsWith("00")) {
    candidate = `+${digits.slice(2)}`;
  } else if (!phone.startsWith("+") && /^549?\d{10}$/.test(digits)) {
    candidate = `+${digits}`;
  }

  const parsed = parsePhoneNumberFromString(candidate, {
    defaultCountry: "AR",
    extract: false,
  });

  if (!parsed?.isValid() || parsed.ext) return null;
  const nationalNumber = parsed.country === "AR" && parsed.nationalNumber.length === 11
    ? parsed.nationalNumber.slice(1)
    : parsed.nationalNumber;
  return /^(\d)\1+$/.test(nationalNumber) ? null : parsed.number;
}

export function isValidContactEmail(value: string) {
  if (value.length > ORDER_FIELD_LIMITS.email || singleLineControls.test(value)) return false;
  const parts = value.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !emailLocalPattern.test(local) ||
      local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;

  const labels = domain.split(".");
  return labels.length >= 2 && labels.every((label) => domainLabelPattern.test(label)) &&
    /^[a-zA-Z]{2,63}$/.test(labels.at(-1) ?? "");
}

export function validateOrderContact(
  value: unknown,
  fulfillmentMode: "pickup" | "delivery",
  notesValue: unknown = "",
): ContactValidation {
  const input = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  const name = normalizeSingleLine(readString(input.name));
  const phone = readString(input.phone);
  const email = readString(input.email);
  const address = normalizeSingleLine(readString(input.address));
  const locality = normalizeSingleLine(readString(input.locality));
  const province = readString(input.province);
  const notes = readString(notesValue);
  const fieldErrors: OrderFieldErrors = {};

  if (!name) {
    fieldErrors.name = "Ingresá tu nombre.";
  } else if (name.length > ORDER_FIELD_LIMITS.name ||
      !namePattern.test(name) || (name.match(/\p{L}/gu)?.length ?? 0) < 2) {
    fieldErrors.name = "Ingresá un nombre de entre 2 y 90 caracteres. Usá letras, espacios, apóstrofes o guiones.";
  }

  const normalizedPhone = normalizeContactPhone(phone);
  if (!phone) {
    fieldErrors.phone = "Ingresá tu teléfono con código de área.";
  } else if (!normalizedPhone) {
    fieldErrors.phone = "Revisá el teléfono. Incluí el código de área, por ejemplo 11 2345-6789, o el prefijo internacional con +.";
  }

  if (!email) {
    fieldErrors.email = "Ingresá tu email para recibir el comprobante.";
  } else if (!isValidContactEmail(email)) {
    fieldErrors.email = "Ingresá un email válido, por ejemplo nombre@gmail.com (máximo 120 caracteres).";
  }

  if (!locality) {
    fieldErrors.locality = "Ingresá tu localidad, aunque retires el pedido.";
  } else if (locality.length > ORDER_FIELD_LIMITS.locality ||
      !/^[\p{L}\p{M}\d .,'’()-]+$/u.test(locality) || (locality.match(/\p{L}/gu)?.length ?? 0) < 2) {
    fieldErrors.locality = "Revisá la localidad. Por ejemplo, Villa Devoto o Tigre.";
  }
  if (!(provinces as readonly string[]).includes(province)) {
    fieldErrors.province = "Elegí tu provincia.";
  }

  if (fulfillmentMode === "delivery" && !address) {
    fieldErrors.address = "Ingresá la dirección de entrega con calle y altura.";
  } else if (fulfillmentMode === "delivery" &&
      (address.length < 5 || address.length > ORDER_FIELD_LIMITS.address ||
       singleLineControls.test(address) || !/\p{L}{2}/u.test(address) || !/\d/.test(address))) {
    fieldErrors.address = "Ingresá calle y altura, por ejemplo Av. San Martín 1234 (máximo 180 caracteres).";
  }

  if ((notesValue !== undefined && typeof notesValue !== "string") ||
      notes.length > ORDER_FIELD_LIMITS.notes) {
    fieldErrors.notes = "Las notas pueden tener hasta 1000 caracteres.";
  }

  if (!normalizedPhone || Object.keys(fieldErrors).length) return { success: false, fieldErrors };

  return {
    success: true,
    customer: {
      name,
      phone: normalizedPhone,
      email: `${email.slice(0, email.lastIndexOf("@"))}@${email.slice(email.lastIndexOf("@") + 1).toLowerCase()}`,
      address: fulfillmentMode === "delivery" ? address : "",
      locality,
      province,
    },
    notes,
    fieldErrors,
  };
}
