import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { and, eq, gt, gte, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { ipFrom } from "@/lib/ip";

/** Customer accounts. Nothing here gives access to the admin panel: another cookie, other tables. */
const COOKIE = "vz_acc";
/** readable by the page's script: only says «signed in», so favorites know whether to sync */
const FLAG = "vz_in";
const DAYS = 90;
export const MIN_CUSTOMER_PASSWORD = 6;

const sha = (x: string) => createHash("sha256").update(x + (process.env.SESSION_SECRET ?? "")).digest("hex");
export type Account = typeof s.accounts.$inferSelect;
const live = async () => { const t = (await cookies()).get(COOKIE)?.value; return t && /^[a-f0-9]{64}$/.test(t) ? sha(t) : null; };

export const getAccount = cache(async (): Promise<Account | null> => {
  const id = await live(); if (!id) return null;
  const [r] = await db.select({ a: s.accounts }).from(s.accountSessions).innerJoin(s.accounts, eq(s.accounts.id, s.accountSessions.accountId))
    .where(and(eq(s.accountSessions.id, id), gt(s.accountSessions.expiresAt, new Date()))).limit(1);
  if (!r) return null;
  if (Date.now() - r.a.lastSeenAt.getTime() > 864e5) db.update(s.accounts).set({ lastSeenAt: new Date() }).where(eq(s.accounts.id, r.a.id)).catch(() => {});
  return r.a;
});

export async function openSession(accountId: number) {
  const token = randomBytes(32).toString("hex");
  await db.insert(s.accountSessions).values({ id: sha(token), accountId, expiresAt: new Date(Date.now() + DAYS * 864e5) });
  const c = await cookies(), o = { sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: DAYS * 86400 };
  c.set(COOKIE, token, { ...o, httpOnly: true }); c.set(FLAG, "1", o);
}
export async function closeSession() {
  const id = await live(); if (id) await db.delete(s.accountSessions).where(eq(s.accountSessions.id, id));
  const c = await cookies(); c.delete(COOKIE); c.delete(FLAG);
}
/** after a password change every other phone is signed out */
export async function closeOtherSessions(accountId: number) {
  const id = await live();
  await db.delete(s.accountSessions).where(and(eq(s.accountSessions.accountId, accountId), id ? ne(s.accountSessions.id, id) : undefined));
}

export const hashPw = (p: string) => bcrypt.hash(p, 11);
const NOBODY = "$2a$11$C6UzMDM.H6dfI/f/IKcEeO5Z0r1mE6m8m6mF5m0n5mJ3m1v8pQz1K"; // compared when there is no such phone, so both cases take the same time
export const checkPw = (p: string, hash?: string) => bcrypt.compare(p, hash ?? NOBODY).catch(() => false);

/** Too many wrong passwords: 5 per phone, 60 per IP (mobile operators share one IP) in 15 minutes. Kept in the DB, apart from staff logins. */
export async function tooMany(phone: string) {
  const since = new Date(Date.now() - 15 * 60_000), ip = `acc:${ipFrom(await headers())}`.slice(0, 64);
  const n = async (by: ReturnType<typeof eq>) => (await db.select({ c: sql<number>`count(*)::int` }).from(s.loginAttempts).where(and(by, eq(s.loginAttempts.success, false), gte(s.loginAttempts.createdAt, since))))[0].c;
  return (await n(eq(s.loginAttempts.email, `acc:${phone}`))) >= 5 || (await n(eq(s.loginAttempts.ip, ip))) >= 60;
}
export async function noteAttempt(phone: string, success: boolean) {
  await db.insert(s.loginAttempts).values({ email: `acc:${phone}`, ip: `acc:${ipFrom(await headers())}`.slice(0, 64), success });
}
export const codeHash = (accountId: number, code: string) => sha(`reset:${accountId}:${code}`);
