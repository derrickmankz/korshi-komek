import { pgTable, boolean, doublePrecision, integer, text, timestamp } from "drizzle-orm/pg-core";

export const tasksTable = pgTable("tasks", {
  id: text("id").primaryKey(),
  ownerId: text("owner_id").notNull(),
  executorId: text("executor_id"),
  title: text("title").notNull(),
  description: text("description").notNull(),
  category: text("category").notNull(),
  status: text("status").notNull().default("open"),
  awaitingReview: boolean("awaiting_review").notNull().default(false),
  priceTenge: integer("price_tenge").notNull(),
  useEscrow: boolean("use_escrow").notNull().default(true),
  address: text("address").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  distanceMeters: integer("distance_meters").notNull().default(0),
  deadline: timestamp("deadline", { withTimezone: true }),
  escrowAmountTenge: integer("escrow_amount_tenge"),
  escrowCommissionTenge: integer("escrow_commission_tenge"),
  escrowPayoutTenge: integer("escrow_payout_tenge"),
  escrowStatus: text("escrow_status"),
  acceptedOfferId: text("accepted_offer_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
});
export type TaskRow = typeof tasksTable.$inferSelect;
