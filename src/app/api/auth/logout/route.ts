import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/lib/auth";
import { logActivity } from "@/lib/audit";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await logActivity({
      userId: user.id,
      action: "LOGOUT",
      module: "AUTH",
      entityType: "User",
      entityId: user.id,
      summary: `${user.name} signed out`,
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ success: true });
}
