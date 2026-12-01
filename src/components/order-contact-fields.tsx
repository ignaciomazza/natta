"use client";

import { useState } from "react";
import { provinces } from "@/lib/provinces";
import { UserRound } from "lucide-react";
import {
  ORDER_FIELD_LIMITS,
  type OrderContactField,
  type OrderCustomer,
  type OrderFieldErrors,
} from "@/lib/order-validation";

const fields = [
  { name: "name", label: "Nombre", placeholder: "Tu nombre", autoComplete: "name", type: "text" },
  { name: "phone", label: "Teléfono", placeholder: "11 2345-6789", autoComplete: "tel", type: "tel" },
  { name: "email", label: "Email", placeholder: "Para enviarte el comprobante", autoComplete: "email", type: "email" },
  { name: "locality", label: "Localidad", placeholder: "Por ejemplo, Villa Devoto o Tigre", autoComplete: "address-level2", type: "text" },
  { name: "address", label: "Dirección", placeholder: "Calle, número, piso o departamento", autoComplete: "street-address", type: "text" },
] as const;

export function OrderContactFields({
  customer,
  delivery,
  notes,
  errors,
  showErrors,
  onCustomerChange,
  onNotesChange,
}: {
  customer: OrderCustomer;
  delivery: boolean;
  notes: string;
  errors: OrderFieldErrors;
  showErrors: boolean;
  onCustomerChange: (field: keyof OrderCustomer, value: string) => void;
  onNotesChange: (value: string) => void;
}) {
  const [touched, setTouched] = useState<Partial<Record<OrderContactField, boolean>>>({});
  const visibleError = (field: OrderContactField) =>
    showErrors || touched[field] ? errors[field] : undefined;

  return (
    <div className="order-card space-y-4 rounded-[20px] bg-[var(--cream)] p-4 shadow-[0_10px_24px_rgba(43,26,24,0.09)] sm:space-y-5 sm:rounded-[24px] sm:p-5">
      <div>
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--sage)] sm:text-sm sm:tracking-[0.2em]">
          <UserRound className="h-4 w-4" />
          Datos de contacto
        </p>
        <p className="mt-1.5 text-sm leading-6 text-[var(--chocolate)]/68">
          Completá tus datos e indicá la localidad y provincia donde vivís, aunque retires por otra sucursal. Las notas son opcionales.
        </p>
      </div>

      {fields.filter((field) => field.name !== "address" || delivery).map((field) => {
        const error = visibleError(field.name);
        const id = `order-${field.name}`;
        return (
          <div className="flex flex-col gap-3" key={field.name}>
            <label className="text-sm font-medium" htmlFor={id}>{field.label}</label>
            <input
              aria-describedby={error ? `${id}-error` : field.name === "phone" ? `${id}-hint` : undefined}
              aria-invalid={Boolean(error)}
              autoCapitalize={field.name === "email" ? "none" : undefined}
              autoComplete={field.autoComplete}
              className="h-12 w-full rounded-[1rem] bg-white/68 px-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.86),0_5px_14px_rgba(43,26,24,0.06)] outline-none transition focus:bg-white focus:shadow-[inset_0_0_0_1px_rgba(64,58,55,0.18),0_7px_18px_rgba(43,26,24,0.08)] aria-invalid:ring-1 aria-invalid:ring-red-500 sm:h-14 sm:rounded-[1.25rem]"
              id={id}
              inputMode={field.name === "phone" ? "tel" : field.name === "email" ? "email" : undefined}
              maxLength={ORDER_FIELD_LIMITS[field.name]}
              name={field.name}
              onBlur={() => setTouched((current) => ({ ...current, [field.name]: true }))}
              onChange={(event) => onCustomerChange(field.name, event.target.value)}
              placeholder={field.placeholder}
              required
              spellCheck={field.name === "email" ? false : undefined}
              type={field.type}
              value={customer[field.name]}
            />
            {field.name === "phone" && !error ? (
              <p className="text-xs leading-5 text-[var(--chocolate)]/68" id={`${id}-hint`}>
                Incluí el código de área. Si es de otro país, agregá el prefijo con +.
              </p>
            ) : null}
            {error ? <p className="text-sm leading-5 text-red-700" id={`${id}-error`} aria-live="polite">{error}</p> : null}
          </div>
        );
      })}

      <div className="flex flex-col gap-3">
        <label className="text-sm font-medium" htmlFor="order-province">Provincia</label>
        <select
          aria-describedby={visibleError("province") ? "order-province-error" : undefined}
          aria-invalid={Boolean(visibleError("province"))}
          autoComplete="address-level1"
          className="h-12 w-full rounded-[1rem] bg-white/68 px-4 shadow-[0_5px_14px_rgba(43,26,24,0.06)] outline-none focus:bg-white aria-invalid:ring-1 aria-invalid:ring-red-500 sm:h-14 sm:rounded-[1.25rem]"
          id="order-province"
          name="province"
          onBlur={() => setTouched((current) => ({ ...current, province: true }))}
          onChange={(event) => onCustomerChange("province", event.target.value)}
          required
          value={customer.province}
        >
          <option value="">Elegí tu provincia</option>
          {provinces.map((province) => <option key={province} value={province}>{province}</option>)}
        </select>
        {visibleError("province") ? <p className="text-sm leading-5 text-red-700" id="order-province-error" aria-live="polite">{visibleError("province")}</p> : null}
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-sm font-medium" htmlFor="order-notes">Notas (opcional)</label>
        <textarea
          aria-describedby={visibleError("notes") ? "order-notes-error" : undefined}
          aria-invalid={Boolean(visibleError("notes"))}
          className="min-h-20 w-full resize-none rounded-[1rem] bg-white/68 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.86),0_5px_14px_rgba(43,26,24,0.06)] outline-none transition focus:bg-white focus:shadow-[inset_0_0_0_1px_rgba(64,58,55,0.18),0_7px_18px_rgba(43,26,24,0.08)] aria-invalid:ring-1 aria-invalid:ring-red-500 sm:min-h-24 sm:rounded-[1.25rem]"
          id="order-notes"
          maxLength={ORDER_FIELD_LIMITS.notes}
          name="notes"
          onBlur={() => setTouched((current) => ({ ...current, notes: true }))}
          onChange={(event) => onNotesChange(event.target.value)}
          placeholder="Horario preferido o aclaraciones."
          value={notes}
        />
        {visibleError("notes") ? <p className="text-sm leading-5 text-red-700" id="order-notes-error" aria-live="polite">{visibleError("notes")}</p> : null}
      </div>
    </div>
  );
}
