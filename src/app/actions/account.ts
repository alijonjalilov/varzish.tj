"use server";
import { and, eq, inArray, isNull, lt, sql } from "drizzle-orm";
import { timingSafeEqual } from "crypto";
import { headers } from "next/headers";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { normalizePhone } from "@/lib/format";
import { ipFrom } from "@/lib/ip";
import { hit } from "@/lib/ratelimit";
import { checkPw, closeOtherSessions, closeSession, codeHash, getAccount, hashPw, MIN_CUSTOMER_PASSWORD, noteAttempt, openSession, tooMany } from "@/lib/account";

/** codes the form turns into words */
type Err = "check" | "taken" | "wrong" | "locked" | "weak" | "code" | "rate" | "out" | "name";
type Res<T = object> = ({ ok: true } & T) | { ok: false; error: Err };
const no = (error: Err) => ({ ok: false as const, error });

const Phone = z.string().max(25).transform((x) => normalizePhone(x)).refine((x): x is string => !!x && /^\+992\d{9}$/.test(x));
const Password = z.string().min(MIN_CUSTOMER_PASSWORD).max(72);
const Name = z.string().trim().min(2).max(80);
const Favs = z.array(z.number().int().positive()).max(200).catch([]);
const Tokens = z.array(z.string().regex(/^[\w-]{20,48}$/)).max(30).catch([]);
/** «123456», «111111», the phone itself: the first things anybody would try */
const weak = (p: string, phone: string) => /^(.)\1+$/.test(p) || "01234567890".includes(p) || "09876543210".includes(p) || /^(qwerty|password|parol)/i.test(p) || (/^\d+$/.test(p) && phone.endsWith(p));
const limited = async (k: string, max: number, ms: number) => hit(`${k}:${ipFrom(await headers())}`, max, ms);

/** Orders made on this device with the same phone move into the account. Others' orders can't: the secret link is needed. */
async function adopt(accountId: number, phone: string, tokens: string[]) {
  if (tokens.length) await db.update(s.orders).set({ accountId }).where(and(inArray(s.orders.publicToken, tokens), eq(s.orders.phone, phone), isNull(s.orders.accountId)));
}
async function mergeFavs(a: { id: number; favorites: number[] }, mine: number[]) {
  const all = [...new Set([...mine, ...(a.favorites ?? [])])].slice(0, 200);
  await db.update(s.accounts).set({ favorites: all, lastSeenAt: new Date() }).where(eq(s.accounts.id, a.id));
  return all;
}

export async function register(input: { name: string; phone: string; password: string; consent: boolean; website?: string; favorites: number[]; orders: string[] }): Promise<Res<{ favorites: number[] }>> {
  const r = z.object({ name: Name, phone: Phone, password: Password, consent: z.literal(true), website: z.string().max(0).optional(), favorites: Favs, orders: Tokens }).safeParse(input);
  if (!r.success) return no("check");
  if (await limited("reg", 60, 3600_000)) return no("rate");
  const d = r.data, phone = d.phone as string;
  if (weak(d.password, phone)) return no("weak");
  const [a] = await db.insert(s.accounts).values({ phone, name: d.name, passwordHash: await hashPw(d.password), favorites: d.favorites, consentAt: new Date() }).onConflictDoNothing().returning();
  if (!a) return no("taken");
  await adopt(a.id, phone, d.orders); await openSession(a.id);
  return { ok: true, favorites: d.favorites };
}

export async function signIn(input: { phone: string; password: string; favorites: number[]; orders: string[] }): Promise<Res<{ favorites: number[] }>> {
  const r = z.object({ phone: Phone, password: z.string().min(1).max(200), favorites: Favs, orders: Tokens }).safeParse(input);
  if (!r.success) return no("wrong");
  const phone = r.data.phone as string;
  if (await tooMany(phone)) return no("locked");
  const a = await db.query.accounts.findFirst({ where: eq(s.accounts.phone, phone) });
  const ok = await checkPw(r.data.password, a?.passwordHash);
  await noteAttempt(phone, !!(a && ok));
  if (!a || !ok) return no("wrong");
  await adopt(a.id, phone, r.data.orders); await openSession(a.id);
  return { ok: true, favorites: await mergeFavs(a, r.data.favorites) };
}

/** Returns the order links that belong to the account, so a shared phone forgets them. */
export async function signOut(): Promise<{ orders: string[] }> {
  const a = await getAccount();
  const rows = a ? await db.select({ t: s.orders.publicToken }).from(s.orders).where(eq(s.orders.accountId, a.id)) : [];
  await closeSession();
  return { orders: rows.map((x) => x.t) };
}

export async function saveProfile(input: { name: string; city: string; address: string }): Promise<Res> {
  const a = await getAccount(); if (!a) return no("out");
  const r = z.object({ name: Name, city: z.string().trim().max(80), address: z.string().trim().max(300) }).safeParse(input);
  if (!r.success) return no("check");
  // the name changes once, and the condition is in the same statement: two quick saves can't change it twice
  if (r.data.name !== a.name) {
    const [done] = await db.update(s.accounts).set({ name: r.data.name, nameChangedAt: new Date() }).where(and(eq(s.accounts.id, a.id), isNull(s.accounts.nameChangedAt))).returning({ id: s.accounts.id });
    if (!done) return no("name");
  }
  await db.update(s.accounts).set({ city: r.data.city || null, address: r.data.address || null }).where(eq(s.accounts.id, a.id));
  return { ok: true };
}

export async function changePassword(input: { current: string; next: string }): Promise<Res> {
  const a = await getAccount(); if (!a) return no("out");
  const r = z.object({ current: z.string().max(200), next: Password }).safeParse(input);
  if (!r.success) return no("check");
  if (await tooMany(a.phone)) return no("locked");
  const ok = await checkPw(r.data.current, a.passwordHash);
  await noteAttempt(a.phone, ok);
  if (!ok) return no("wrong");
  if (weak(r.data.next, a.phone)) return no("weak");
  await db.update(s.accounts).set({ passwordHash: await hashPw(r.data.next) }).where(eq(s.accounts.id, a.id));
  await closeOtherSessions(a.id);
  return { ok: true };
}

/** The answer is the same whether or not there is such an account. */
async function rightCode(phone: string, code: string) {
  const a = await db.query.accounts.findFirst({ where: eq(s.accounts.phone, phone) });
  if (!a?.resetCodeHash || !a.resetExpiresAt || a.resetExpiresAt < new Date()) return null;
  // the try is counted first, in one statement: parallel guesses can't slip past the limit of 5
  const [t] = await db.update(s.accounts).set({ resetTries: sql`${s.accounts.resetTries} + 1` }).where(and(eq(s.accounts.id, a.id), lt(s.accounts.resetTries, 5))).returning({ hash: s.accounts.resetCodeHash });
  return t?.hash && timingSafeEqual(Buffer.from(t.hash), Buffer.from(codeHash(a.id, code))) ? a : null;
}

export async function askReset(phoneRaw: string): Promise<Res> {
  const p = Phone.safeParse(phoneRaw); if (!p.success) return no("check");
  if (await limited("reset", 10, 3600_000)) return no("rate");
  await db.update(s.accounts).set({ resetAskedAt: new Date() }).where(eq(s.accounts.phone, p.data as string));
  return { ok: true };
}

/** Step 1: is the code from the call right? Every try counts; a right one frees the counter for the next step. */
export async function checkReset(phoneRaw: string, code: string): Promise<Res> {
  const r = z.object({ phone: Phone, code: z.string().regex(/^\d{6}$/) }).safeParse({ phone: phoneRaw, code });
  if (!r.success) return no("code");
  if (await limited("resetcode", 20, 3600_000)) return no("rate");
  const a = await rightCode(r.data.phone as string, r.data.code);
  if (!a) return no("code");
  await db.update(s.accounts).set({ resetTries: 0 }).where(eq(s.accounts.id, a.id));
  return { ok: true };
}

export async function finishReset(input: { phone: string; code: string; password: string }): Promise<Res<{ favorites: number[] }>> {
  const r = z.object({ phone: Phone, code: z.string().regex(/^\d{6}$/), password: Password }).safeParse(input);
  if (!r.success) return no("check");
  if (await limited("resetcode", 20, 3600_000)) return no("rate");
  const phone = r.data.phone as string;
  if (weak(r.data.password, phone)) return no("weak");
  const a = await rightCode(phone, r.data.code);
  if (!a) return no("code");
  await db.update(s.accounts).set({ passwordHash: await hashPw(r.data.password), resetAskedAt: null, resetCodeHash: null, resetExpiresAt: null, resetTries: 0 }).where(eq(s.accounts.id, a.id));
  await db.delete(s.accountSessions).where(eq(s.accountSessions.accountId, a.id));
  await openSession(a.id);
  return { ok: true, favorites: a.favorites ?? [] };
}

export async function deleteAccount(password: string): Promise<Res> {
  const a = await getAccount(); if (!a) return no("out");
  if (await tooMany(a.phone)) return no("locked");
  const ok = await checkPw(String(password).slice(0, 200), a.passwordHash);
  await noteAttempt(a.phone, ok);
  if (!ok) return no("wrong");
  await closeSession();
  await db.delete(s.accounts).where(eq(s.accounts.id, a.id));
  return { ok: true };
}

/** Favorites follow the account to other phones. `null` — just give me the saved ones. */
export async function syncFavorites(ids: number[] | null): Promise<number[] | null> {
  const a = await getAccount(); if (!a) return null;
  if (ids === null) return a.favorites ?? [];
  if (await limited("fav", 120, 60_000)) return null;
  const list = Favs.parse(ids);
  await db.update(s.accounts).set({ favorites: list }).where(eq(s.accounts.id, a.id));
  return list;
}
