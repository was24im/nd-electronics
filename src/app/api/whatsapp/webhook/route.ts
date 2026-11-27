import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Meta WhatsApp Cloud API Webhook Verification
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;
  if (mode === "subscribe" && expectedToken && token === expectedToken) {
    return new Response(challenge || "", { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

// Delivery status updates & incoming messages
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const entries = body?.entry || [];

    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const statuses = change?.value?.statuses || [];
        for (const st of statuses) {
          if (st.id && st.status) {
            await prisma.whatsAppMessage.updateMany({
              where: { providerMessageId: st.id },
              data: { status: String(st.status).toUpperCase() },
            });
          }
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("WhatsApp webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
