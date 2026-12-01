import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { CobotsApiError, cobotsApi, cobotsErrorResponse, cobotsJsonBody, cobotsResponse } from "@/lib/cobots-api";
import { getBranchBySlug, branchAllowsDelivery } from "@/lib/branches";
import { validateOrderContact } from "@/lib/order-validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = await cobotsJsonBody(request);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new CobotsApiError(400, { error: "Datos inválidos." });
    }
    if (body.fulfillmentMode !== "pickup" && body.fulfillmentMode !== "delivery") {
      throw new CobotsApiError(400, { error: "Elegí retiro o envío para tu pedido." });
    }
    const branch = getBranchBySlug(typeof body.branch === "string" ? body.branch : "");
    if (!branch) throw new CobotsApiError(400, { error: "Elegí una sucursal válida." });
    if (body.fulfillmentMode === "delivery" && !branchAllowsDelivery(branch)) {
      throw new CobotsApiError(400, { error: "Devoto solo admite retiro en Quevedo 3430." });
    }
    const contact = validateOrderContact(body.customer, body.fulfillmentMode, body.notes);
    if (!contact.success) {
      throw new CobotsApiError(400, {
        error: Object.values(contact.fieldErrors)[0],
        fieldErrors: contact.fieldErrors,
      });
    }
    return cobotsResponse(await cobotsApi("/api/storefront/natta/orders", {
      ...body,
      paymentOption: branch.slug === "devoto" || body.fulfillmentMode === "delivery" ? "full" : body.paymentOption,
      customer: { ...contact.customer, address: contact.customer.address || undefined },
      notes: contact.notes || undefined,
      requestId: body.requestId || randomUUID(),
    }));
  } catch (error) {
    return cobotsErrorResponse(error);
  }
}
