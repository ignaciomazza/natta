"use client";

import { useState } from "react";
import { Check, LoaderCircle, TicketPercent } from "lucide-react";

export function CouponField({
  requestedCode,
  appliedCode,
  hasDiscount,
  loading,
  disabled,
  error,
  onApply,
  onRemove,
}: {
  requestedCode: string | null;
  appliedCode: string | null;
  hasDiscount: boolean;
  loading: boolean;
  disabled: boolean;
  error: string | null;
  onApply: (couponCode: string) => void;
  onRemove: () => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const code = draft ?? requestedCode ?? "";
  const entryError = validationError ?? (draft === null ? error : null);

  function apply() {
    const couponCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,24}$/.test(couponCode)) {
      setValidationError("Usá entre 3 y 24 letras, números o guiones.");
      return;
    }
    setDraft(null);
    setValidationError(null);
    onApply(couponCode);
  }

  function remove() {
    setDraft(null);
    setValidationError(null);
    onRemove();
  }

  return (
    <section className="min-w-0" aria-label="Cupón de descuento">
      {appliedCode ? (
        <div className="flex items-start justify-between gap-3 text-sm">
          <div className="flex min-w-0 items-start gap-2 text-[var(--sage)]" role="status">
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="break-words font-semibold">{appliedCode} {hasDiscount ? "aplicado" : "ingresado"}</p>
              {!hasDiscount ? (
                <p className="mt-1 text-xs leading-5 text-[var(--chocolate)]/70">Tu pedido ya tiene una promoción con un beneficio igual o mayor.</p>
              ) : null}
            </div>
          </div>
          <button className="min-h-10 shrink-0 px-1 text-xs underline underline-offset-4 transition hover:text-[var(--sage)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sage)]" type="button" disabled={disabled} onClick={remove}>Quitar</button>
        </div>
      ) : (
        <>
          <label className="flex items-center gap-2 text-sm font-semibold text-[var(--chocolate)]" htmlFor="coupon-code">
            <TicketPercent className="h-4 w-4 text-[var(--sage)]" aria-hidden="true" />
            <span>Cupón de descuento <span className="font-normal text-[var(--chocolate)]/60">(opcional)</span></span>
          </label>
          <div id="coupon-entry" className="mt-3">
            <div className="flex max-w-xl gap-2">
              <input
                id="coupon-code"
                className="h-11 min-w-0 flex-1 rounded-xl bg-white/68 px-3 text-sm uppercase outline-none transition focus:bg-white focus:shadow-[inset_0_0_0_1px_rgba(64,58,55,0.3)]"
                value={code}
                placeholder="Ingresá tu cupón"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={24}
                disabled={disabled || loading}
                aria-invalid={Boolean(entryError)}
                aria-describedby={entryError ? "coupon-error" : undefined}
                onChange={(event) => { setDraft(event.target.value.toUpperCase()); setValidationError(null); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    if (!disabled && !loading && code.trim()) apply();
                  }
                }}
              />
              <button
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--chocolate)] px-4 text-sm font-semibold text-[var(--milk)] transition hover:bg-[var(--sage)] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--sage)]"
                type="button"
                disabled={disabled || loading || !code.trim()}
                onClick={apply}
              >
                {loading ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : null}
                {loading ? "Aplicando…" : "Aplicar"}
              </button>
            </div>
            {entryError ? <p className="mt-2 text-sm text-red-700" id="coupon-error" role="alert">{entryError}</p> : null}
            {requestedCode ? (
              <button className="mt-1 min-h-10 text-xs underline underline-offset-4" type="button" disabled={disabled} onClick={remove}>Quitar</button>
            ) : null}
            {loading ? <p className="sr-only" role="status">Estamos validando tu cupón.</p> : null}
          </div>
        </>
      )}
    </section>
  );
}
