import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSessionToken,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logActivity } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(["admin", "staff"]).optional(),
});

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    if (!user || user.deletedAt) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      return NextResponse.json(
        { error: "Your account is deactivated. Contact the administrator." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // If logging in via /admin/login, ensure user is permitted in admin portal
    if (
      parsed.data.portal === "admin" &&
      !user.isSuperAdmin &&
      !["super-admin", "manager", "accountant"].includes(user.role.slug)
    ) {
      return NextResponse.json(
        {
          error:
            "This account does not have Admin Dashboard access. Please sign in via the Staff Portal.",
        },
        { status: 403 }
      );
    }

    const token = await createSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      isSuperAdmin: user.isSuperAdmin,
      roleSlug: user.role.slug,
    });

    await setSessionCookie(token);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await logActivity({
      userId: user.id,
      action: "LOGIN",
      module: "AUTH",
      entityType: "User",
      entityId: user.id,
      summary: `${user.name} (${user.role.name}) signed in via ${parsed.data.portal || "portal"}`,
      ipAddress: ip,
    });

    const redirectTo =
      parsed.data.portal === "staff"
        ? "/staff/dashboard"
        : user.isSuperAdmin ||
          ["super-admin", "manager", "accountant"].includes(user.role.slug)
        ? "/admin/dashboard"
        : "/staff/dashboard";

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        roleName: user.role.name,
        roleSlug: user.role.slug,
      },
      redirectTo,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Authentication failed. Please try again." },
      { status: 500 }
    );
  }
}
