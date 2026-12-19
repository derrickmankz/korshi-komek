import { db, adminActionsTable } from "@workspace/db";
import { generateId } from "./ids";
import { logger } from "./logger";

export type AdminActionKind =
  | "user_update"
  | "user_block"
  | "user_unblock"
  | "user_delete"
  | "user_verify_email"
  | "user_resend_verification"
  | "user_unlink_telegram"
  | "user_password_reset"
  | "user_make_admin"
  | "user_remove_admin"
  | "wallet_adjust";

export async function logAdminAction(
  adminId: string,
  targetUserId: string | null,
  kind: AdminActionKind,
  details?: string,
): Promise<void> {
  try {
    await db.insert(adminActionsTable).values({
      id: generateId("adm"),
      adminId,
      targetUserId,
      kind,
      details: details ?? null,
    });
  } catch (err) {
    // Журнал не должен ломать само действие
    logger.warn({ err, kind }, "Failed to write admin audit log");
  }
}
