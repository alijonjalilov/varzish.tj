import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { PermissionKey } from "./permissions";

const COOKIE = "vz_admin";
const SESSION_DAYS = 7;
const MAX_FAILS_PER_EMAIL = 5;
const MAX_FAILS_PER_IP = 20;
const WINDOW_MIN = 15;

export type Role = "OWNER" | "STAFF" | "COURIER";
export type AdminUser = {
  id: number; login: string; name: string; role: Role; isOwner: boolean; courierId: number | null; permissions: Set<string>;
};

/** Logins: letters (any alphabet), digits, dot, dash, underscore, @ — 3–40 chars, case-insensitive. */
export const LOGIN_RE = /^[\p{L}\p{N}._@-]{3,40}$/u;
export const MIN_PASSWORD = 5;
export const normLogin = (v: string) => v.trim().toLowerCase();

const sha = (s: string) => createHash("sha256").update(s + (process.env.SESSION_SECRET ?? "")).digest("hex");

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}

export async function hashPassword(pw: string) {
  return bcrypt.hash(pw, 12);
}

export async function isRateLimited(email: string, ip: string) {
  const since = new Date(Date.now() - WINDOW_MIN * 60_000);
  const [byEmail] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.email, email), eq(schema.loginAttempts.success, false), gte(schema.loginAttempts.createdAt, since)));
  const [byIp] = await db.select({ c: sql<number>`count(*)::int` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.ip, ip), eq(schema.loginAttempts.success, false), gte(schema.loginAttempts.createdAt, since)));
  return byEmail.c >= MAX_FAILS_PER_EMAIL || byIp.c >= MAX_FAILS_PER_IP;
}

/** Returns null on success, or an error code. */
export async function login(loginRaw: string, password: string): Promise<null | "invalid" | "locked" | "disabled"> {
  const email = normLogin(loginRaw); // login_attempts.email stores the login
  const ip = await clientIp();
  if (await isRateLimited(email, ip)) return "locked";
  const user = await db.query.users.findFirst({ where: eq(schema.users.login, email) });
  // constant-ish time: always run bcrypt
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv");
  await db.insert(schema.loginAttempts).values({ email, ip, success: !!(user && ok && user.isActive) });
  if (!user || !ok) return "invalid";
  if (!user.isActive) return "disabled";

  const token = randomBytes(32).toString("hex");
  const h = await headers();
  await db.insert(schema.sessions).values({
    id: sha(token), userId: user.id, ip, userAgent: h.get("user-agent")?.slice(0, 300),
    expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000),
  });
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: SESSION_DAYS * 86400,
  });
  await audit(user.id, "auth.login", "user", user.id);
  return null;
}

export async function logout() {
  const c = await cookies();
  const token = c.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessions).where(eq(schema.sessions.id, sha(token)));
  c.delete(COOKIE);
}

export async function getAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const row = await db.select({ user: schema.users, role: schema.roles.key })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .innerJoin(schema.roles, eq(schema.roles.id, schema.users.roleId))
    .where(and(eq(schema.sessions.id, sha(token)), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const r = row[0];
  if (!r || !r.user.isActive) return null;
  const isOwner = r.role === "OWNER";
  let perms = new Set<string>();
  if (!isOwner && r.role !== "COURIER") {
    const p = await db.select({ key: schema.permissions.key }).from(schema.userPermissions)
      .innerJoin(schema.permissions, eq(schema.permissions.id, schema.userPermissions.permissionId))
      .where(eq(schema.userPermissions.userId, r.user.id));
    perms = new Set(p.map((x) => x.key));
  }
  return { id: r.user.id, login: r.user.login, name: r.user.name, role: r.role as Role, isOwner, courierId: r.user.courierId, permissions: perms };
}

export function can(user: AdminUser | null, perm: PermissionKey | "owner") {
  if (!user) return false;
  if (user.isOwner) return true;
  if (perm === "owner") return false;
  return user.permissions.has(perm);
}

/** For pages: redirect to login / 403 page. */
export async function requirePage(perm?: PermissionKey | "owner", opts: { courier?: boolean } = {}) {
  const user = await getAdmin();
  if (!user) redirect("/admin/login");
  // Couriers only ever see their own panel (and their account page)
  if (user.role === "COURIER" && !opts.courier) redirect("/admin/courier");
  if (perm && !can(user, perm)) redirect("/admin/forbidden");
  return user;
}
/** Courier panel pages/actions: only COURIER accounts linked to a courier. */
export async function requireCourierPage() {
  const user = await getAdmin();
  if (!user) redirect("/admin/login");
  if (user.role !== "COURIER" || !user.courierId) redirect("/admin");
  return user as AdminUser & { courierId: number };
}

export class ForbiddenError extends Error { constructor() { super("FORBIDDEN"); } }

/** For server actions & API routes — the real security boundary. */
export async function requireAction(perm?: PermissionKey | "owner", opts: { courier?: boolean } = {}) {
  const user = await getAdmin();
  if (!user) throw new ForbiddenError();
  if (user.role === "COURIER" && !opts.courier) throw new ForbiddenError();
  if (perm && !can(user, perm)) throw new ForbiddenError();
  return user;
}

export async function audit(userId: number | null, action: string, entity?: string, entityId?: string | number, data?: unknown) {
  try {
    await db.insert(schema.auditLogs).values({
      userId, action, entity, entityId: entityId != null ? String(entityId) : null,
      data: data as object | undefined, ip: await clientIp(),
    });
  } catch { /* audit must never break the request */ }
}

export async function requireCourierAction() {
  const user = await getAdmin();
  if (!user || user.role !== "COURIER" || !user.courierId) throw new ForbiddenError();
  return user as AdminUser & { courierId: number };
}
