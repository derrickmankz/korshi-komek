import { pgTable, boolean, integer, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

export const usersTable = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    username: text("username"),
    email: text("email"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }).defaultNow(),
    emailVerificationTokenHash: text("email_verification_token_hash"),
    emailVerificationExpiresAt: timestamp("email_verification_expires_at", { withTimezone: true }),
    phone: text("phone"),
    passwordHash: text("password_hash"),
    addressLine: text("address_line"),
    avatarUrl: text("avatar_url"),
    bio: text("bio"),
    city: text("city"),
    district: text("district"),
    isAdmin: boolean("is_admin").notNull().default(false),
    blockedAt: timestamp("blocked_at", { withTimezone: true }),
    blockedReason: text("blocked_reason"),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    ratingSum: integer("rating_sum").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),
    completedJobs: integer("completed_jobs").notNull().default(0),
    walletBalanceTenge: integer("wallet_balance_tenge").notNull().default(0),
    walletHeldTenge: integer("wallet_held_tenge").notNull().default(0),
    telegramChatId: text("telegram_chat_id"),
    telegramLinkToken: text("telegram_link_token"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow()
  },
  (t) => ({
    emailUnique: uniqueIndex("users_email_unique").on(t.email),
    phoneUnique: uniqueIndex("users_phone_unique").on(t.phone),
    usernameUnique: uniqueIndex("users_username_unique").on(t.username)
  })
);
export type User = typeof usersTable.$inferSelect;
