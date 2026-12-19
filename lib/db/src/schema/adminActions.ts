import { pgTable, text, timestamp, index } from "drizzle-orm/pg-core";

/** Журнал действий администраторов (кто, над кем, что сделал). */
export const adminActionsTable = pgTable(
  "admin_actions",
  {
    id: text("id").primaryKey(),
    adminId: text("admin_id").notNull(),
    targetUserId: text("target_user_id"),
    kind: text("kind").notNull(),
    details: text("details"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    targetIdx: index("admin_actions_target_idx").on(t.targetUserId),
    createdIdx: index("admin_actions_created_idx").on(t.createdAt),
  }),
);

export type AdminActionRow = typeof adminActionsTable.$inferSelect;
