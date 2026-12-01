import { type NextRequest } from "next/server";
import { cobotsApi, cobotsErrorResponse, cobotsJsonBody, cobotsResponse } from "@/lib/cobots-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest, { params }: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await params;
    return cobotsResponse(await cobotsApi(
      `/api/storefront/natta/orders/${encodeURIComponent(orderId)}/discard`,
      await cobotsJsonBody(request),
    ));
  } catch (error) {
    return cobotsErrorResponse(error);
  }
}
