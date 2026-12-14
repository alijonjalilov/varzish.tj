/**
 * Owner access recovery. Requires shell access to the server (Railway → service → Shell, or `railway run`),
 * which only the account owner has. Usage:
 *   npm run owner:reset -- --email owner@example.com --password "new-long-password"
 * If the email does not exist, the first OWNER account is updated (email + password).
 * All sessions of that user are revoked and failed login attempts cleared.
 */
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, pool, schema as s } from "../src/db";

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}
async function main() {
  const email = arg("email")?.trim().toLowerCase();
  const password = arg("password");
  if (!email || !password || password.length < 10) {
    console.error("Usage: npm run owner:reset -- --email you@example.com --password \"at-least-10-chars\"");
    process.exit(1);
  }
  const ownerRole = await db.query.roles.findFirst({ where: eq(s.roles.key, "OWNER") });
  let user = await db.query.users.findFirst({ where: eq(s.users.email, email) });
  if (!user) user = await db.query.users.findFirst({ where: eq(s.users.roleId, ownerRole!.id) });
  const hash = await bcrypt.hash(password, 12);
  if (!user) {
    [user] = await db.insert(s.users).values({ email, name: "Owner", passwordHash: hash, roleId: ownerRole!.id }).returning();
  } else {
    await db.update(s.users).set({ email, passwordHash: hash, roleId: ownerRole!.id, isActive: true }).where(eq(s.users.id, user.id));
    await db.delete(s.sessions).where(eq(s.sessions.userId, user.id));
  }
  await db.delete(s.loginAttempts).where(eq(s.loginAttempts.email, email));
  await db.insert(s.auditLogs).values({ userId: user.id, action: "auth.owner_reset", entity: "user", entityId: String(user.id), ip: "cli" });
  console.log(`✓ owner access restored for ${email}. All sessions revoked.`);
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
