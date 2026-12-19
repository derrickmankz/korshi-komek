import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const activityTable = pgTable("activity_events", {
  id: text("id").primaryKey(),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  taskId: text("task_id"),
  userName: text("user_name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export type ActivityRow = typeof activityTable.$inferSelect;
