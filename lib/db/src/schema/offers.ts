import { pgTable, integer, text, timestamp } from "drizzle-orm/pg-core";

export const offersTable = pgTable("offers", {
  id: text("id").primaryKey(),
  taskId: text("task_id").notNull(),
  executorId: text("executor_id").notNull(),
  priceTenge: integer("price_tenge").notNull(),
  message: text("message").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export type OfferRow = typeof offersTable.$inferSelect;
