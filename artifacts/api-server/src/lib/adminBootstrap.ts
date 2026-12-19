import { inArray, sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { logger } from "./logger";

/** Email'ы из ADMIN_EMAILS (через запятую) автоматически получают права администратора. */
export function adminEmails(): string[] {
  return (process.env["ADMIN_EMAILS"] ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isBootstrapAdminEmail(email: string): boolean {
  return adminEmails().includes(email.trim().toLowerCase());
}

/** При старте сервера выдаёт права уже зарегистрированным пользователям из ADMIN_EMAILS. */
export async function promoteBootstrapAdmins(): Promise<void> {
  const emails = adminEmails();
  if (emails.length === 0) return;
  const promoted = await db
    .update(usersTable)
    .set({ isAdmin: true })
    .where(
      sql`${inArray(usersTable.email, emails)} AND ${usersTable.isAdmin} = false`,
    )
    .returning({ id: usersTable.id });
  if (promoted.length > 0) {
    logger.info({ count: promoted.length }, "Promoted bootstrap admins from ADMIN_EMAILS");
  }
}

export function isDemoLoginEnabled(): boolean {
  return process.env["ENABLE_DEMO_LOGIN"] === "true" || process.env["NODE_ENV"] !== "production";
}
