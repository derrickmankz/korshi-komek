import { pgTable, integer, text, timestamp } from "drizzle-orm/pg-core";

export const walletTransactionsTable = pgTable("wallet_transactions", {
  id: text("id").primaryKey(),
  userId: text("user_id").notNull(),
  taskId: text("task_id"),
  kind: text("kind").notNull(),
  amountTenge: integer("amount_tenge").notNull(),
  description: text("description").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export type WalletTransactionRow = typeof walletTransactionsTable.$inferSelect;
