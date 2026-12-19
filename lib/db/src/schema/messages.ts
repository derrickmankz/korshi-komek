import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const taskMessagesTable = pgTable("task_messages", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  fromUserId: text("from_user_id").notNull(),
  text: text("text").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export type TaskMessageRow = typeof taskMessagesTable.$inferSelect;
