import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export const SESSION_COOKIE_NAME = "nde_session";

function getSecretKey() {
  const secret =
    process.env.AUTH_SECRET || "nde-fallback-dev-secret-change-me-immediately";
  return new TextEncoder().encode(secret);
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  isSuperAdmin: boolean;
  roleSlug: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  isSuperAdmin: boolean;
  isActive: boolean;
  roleId: string;
  roleName: string;
  roleSlug: string;
  permissions: string[];
  employeeCode?: string | null;
  designation?: string | null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.userId || typeof payload.userId !== "string") return null;
    return {
      userId: payload.userId,
      email: String(payload.email || ""),
      name: String(payload.name || ""),
      isSuperAdmin: Boolean(payload.isSuperAdmin),
      roleSlug: String(payload.roleSlug || ""),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const isHttps = process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://") ?? false;
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Always validates the session against PostgreSQL so deactivated users
 * or updated role permissions take effect immediately.
 */
export async function getSessionUser(): Promise<AuthUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const payload = await verifySessionToken(token);
    if (!payload) return null;

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
        staffProfile: {
          select: { employeeCode: true, designation: true },
        },
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      return null;
    }

    const permissions = user.isSuperAdmin
      ? ["*"]
      : user.role.permissions.map((rp) => rp.permission.key);

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
      isActive: user.isActive,
      roleId: user.roleId,
      roleName: user.role.name,
      roleSlug: user.role.slug,
      permissions,
      employeeCode: user.staffProfile?.employeeCode ?? null,
      designation: user.staffProfile?.designation ?? null,
    };
  } catch {
    return null;
  }
}

export function hasPermission(user: AuthUser | null, key: string): boolean {
  if (!user) return false;
  if (user.isSuperAdmin || user.permissions.includes("*")) return true;
  return user.permissions.includes(key);
}

export function hasAnyPermission(
  user: AuthUser | null,
  keys: string[]
): boolean {
  if (!user) return false;
  if (user.isSuperAdmin || user.permissions.includes("*")) return true;
  return keys.some((k) => user.permissions.includes(k));
}

export async function requireAuth(loginPath = "/admin/login"): Promise<AuthUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(loginPath);
  }
  return user;
}

export async function requireApiAuth(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      error: Response.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { user };
}

export async function requireApiPermission(
  key: string | string[]
): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const res = await requireApiAuth();
  if (res.error) return res;
  const allowed = Array.isArray(key)
    ? hasAnyPermission(res.user, key)
    : hasPermission(res.user, key);
  if (!allowed) {
    return {
      error: Response.json(
        { error: "Forbidden: insufficient permissions" },
        { status: 403 }
      ),
    };
  }
  return { user: res.user };
}

export async function requireSuperAdminApi(): Promise<
  { user: AuthUser; error?: never } | { user?: never; error: Response }
> {
  const res = await requireApiAuth();
  if (res.error) return res;
  if (!res.user.isSuperAdmin) {
    return {
      error: Response.json(
        { error: "Forbidden: Super Admin access required" },
        { status: 403 }
      ),
    };
  }
  return { user: res.user };
}
