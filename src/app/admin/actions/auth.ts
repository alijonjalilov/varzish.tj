"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { login, logout, requireAction, hashPassword, audit, getAdmin, MIN_PASSWORD } from "@/lib/auth";
import { db, schema as s } from "@/db";

export async function loginAction(_: unknown, fd: FormData) {
  const email = String(fd.get("login") ?? "").slice(0, 191);
  const password = String(fd.get("password") ?? "").slice(0, 200);
  if (!email || !password) return { error: "Введите логин и пароль", email };
  const err = await login(email, password);
  if (err === "locked") return { error: "Слишком много попыток. Попробуйте через 15 минут.", email };
  if (err === "disabled") return { error: "Учётная запись отключена владельцем.", email };
  if (err) return { error: "Неверный логин или пароль", email };
  const me = await getAdmin();
  redirect(me?.role === "COURIER" ? "/admin/courier" : "/admin");
}

export async function logoutAction() {
  await logout();
  redirect("/admin/login");
}

export async function changeOwnPassword(_: unknown, fd: FormData) {
  const me = await requireAction(undefined, { courier: true });
  const cur = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  if (!z.string().min(MIN_PASSWORD).max(200).safeParse(next).success) return { error: `Новый пароль — минимум ${MIN_PASSWORD} символов`, ok: false };
  const u = await db.query.users.findFirst({ where: eq(s.users.id, me.id) });
  if (!u || !(await bcrypt.compare(cur, u.passwordHash))) return { error: "Текущий пароль неверный", ok: false };
  await db.update(s.users).set({ passwordHash: await hashPassword(next) }).where(eq(s.users.id, me.id));
  await audit(me.id, "auth.password_change", "user", me.id);
  return { ok: true, error: null };
}
