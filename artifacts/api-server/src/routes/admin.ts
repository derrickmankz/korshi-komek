import { Router, type IRouter } from "express";
import { eq, ilike, or, desc, and, ne, gte, sql, isNull, isNotNull, inArray, count } from "drizzle-orm";
import {
  db,
  usersTable,
  tasksTable,
  offersTable,
  reviewsTable,
  walletTransactionsTable,
  adminActionsTable,
} from "@workspace/db";
import { getActorId } from "../lib/currentUser";
import {
  serializeAdminUser,
  serializeTask,
  viewerOf,
  serializeWalletTx,
} from "../lib/serializers";
import { generateId } from "../lib/ids";
import { logAdminAction } from "../lib/adminAudit";
import {
  createEmailVerificationToken,
  sendVerificationEmail,
} from "../lib/emailVerification";
import { logger } from "../lib/logger";

const router: IRouter = Router();

async function requireAdmin(
  req: import("express").Request,
  res: import("express").Response,
  next: import("express").NextFunction,
): Promise<void> {
  const actorId = getActorId(req);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, actorId));
  if (!user?.isAdmin) {
    res.status(403).json({ error: "Доступ запрещён" });
    return;
  }
  next();
}

router.use("/admin", requireAdmin);

router.post("/admin/wallet/credit", async (req, res): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const userId = typeof body["userId"] === "string" ? body["userId"].trim() : "";
  const amountTenge = typeof body["amountTenge"] === "number" ? Math.round(body["amountTenge"]) : 0;
  const description =
    typeof body["description"] === "string" && body["description"].trim()
      ? body["description"].trim()
      : amountTenge >= 0
        ? "Ручное пополнение"
        : "Ручное списание";

  if (!userId) {
    res.status(400).json({ error: "userId обязателен" });
    return;
  }
  if (amountTenge === 0) {
    res.status(400).json({ error: "Сумма не может быть 0" });
    return;
  }

  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }

  await db
    .update(usersTable)
    .set({ walletBalanceTenge: sql`wallet_balance_tenge + ${amountTenge}` })
    .where(eq(usersTable.id, userId));

  await db.insert(walletTransactionsTable).values({
    id: generateId("wtx"),
    userId,
    taskId: null,
    kind: "manual_credit",
    amountTenge,
    description,
    createdAt: new Date(),
  });

  await logAdminAction(
    getActorId(req),
    userId,
    "wallet_adjust",
    `${amountTenge > 0 ? "+" : ""}${amountTenge} ₸: ${description}`,
  );

  const [updated] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  res.json(serializeAdminUser(updated!));
});

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [allUsers, newUsers, allTasks] = await Promise.all([
    db.select({ id: usersTable.id }).from(usersTable),
    db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(gte(usersTable.joinedAt, startOfMonth)),
    db.select().from(tasksTable),
  ]);

  const tasksByStatus = {
    open: 0,
    in_progress: 0,
    awaiting_payment: 0,
    completed: 0,
    cancelled: 0,
  } as Record<string, number>;

  let totalEarnedTenge = 0;
  let totalCommissionTenge = 0;
  let totalEscrowTasks = 0;

  for (const task of allTasks) {
    if (task.status in tasksByStatus) tasksByStatus[task.status]++;
    if (task.status === "completed") {
      totalEarnedTenge += task.priceTenge;
      if (task.escrowCommissionTenge) {
        totalCommissionTenge += task.escrowCommissionTenge;
        totalEscrowTasks++;
      }
    }
  }

  res.json({
    totalUsers: allUsers.length,
    newUsersThisMonth: newUsers.length,
    totalTasks: allTasks.length,
    tasksByStatus,
    totalEarnedTenge,
    totalCommissionTenge,
    totalEscrowTasks,
  });
});

function userFilterCondition(filter: string) {
  switch (filter) {
    case "admin":
      return eq(usersTable.isAdmin, true);
    case "blocked":
      return isNotNull(usersTable.blockedAt);
    case "unverified":
      return and(isNotNull(usersTable.email), isNull(usersTable.emailVerifiedAt));
    default:
      return undefined;
  }
}

router.get("/admin/users", async (req, res): Promise<void> => {
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
  const filter = typeof req.query.filter === "string" ? req.query.filter : "all";
  const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);

  const searchCondition = search
    ? or(
        ilike(usersTable.name, `%${search}%`),
        ilike(usersTable.email, `%${search}%`),
        ilike(usersTable.phone, `%${search}%`),
        ilike(usersTable.username, `%${search}%`),
      )
    : undefined;
  const where = and(searchCondition, userFilterCondition(filter));

  const [rows, [totalRow], [allRow], [adminRow], [blockedRow], [unverifiedRow]] =
    await Promise.all([
      db
        .select()
        .from(usersTable)
        .where(where)
        .orderBy(desc(usersTable.joinedAt))
        .limit(limit)
        .offset(offset),
      db.select({ n: count() }).from(usersTable).where(where),
      db.select({ n: count() }).from(usersTable).where(searchCondition),
      db.select({ n: count() }).from(usersTable).where(and(searchCondition, userFilterCondition("admin"))),
      db.select({ n: count() }).from(usersTable).where(and(searchCondition, userFilterCondition("blocked"))),
      db.select({ n: count() }).from(usersTable).where(and(searchCondition, userFilterCondition("unverified"))),
    ]);

  res.json({
    items: rows.map(serializeAdminUser),
    total: totalRow?.n ?? 0,
    counts: {
      all: allRow?.n ?? 0,
      admin: adminRow?.n ?? 0,
      blocked: blockedRow?.n ?? 0,
      unverified: unverifiedRow?.n ?? 0,
    },
  });
});

router.get("/admin/users/:id", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }

  const [
    [ownedRow],
    [executedRow],
    [offersRow],
    [reviewsRow],
    transactions,
    ownedTasks,
    executedTasks,
    actions,
  ] = await Promise.all([
    db.select({ n: count() }).from(tasksTable).where(eq(tasksTable.ownerId, id)),
    db.select({ n: count() }).from(tasksTable).where(eq(tasksTable.executorId, id)),
    db.select({ n: count() }).from(offersTable).where(eq(offersTable.executorId, id)),
    db.select({ n: count() }).from(reviewsTable).where(eq(reviewsTable.toUserId, id)),
    db
      .select()
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.userId, id))
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(15),
    db.select().from(tasksTable).where(eq(tasksTable.ownerId, id)).orderBy(desc(tasksTable.createdAt)).limit(10),
    db.select().from(tasksTable).where(eq(tasksTable.executorId, id)).orderBy(desc(tasksTable.createdAt)).limit(10),
    db
      .select()
      .from(adminActionsTable)
      .where(eq(adminActionsTable.targetUserId, id))
      .orderBy(desc(adminActionsTable.createdAt))
      .limit(30),
  ]);

  const adminIds = [...new Set(actions.map((a) => a.adminId))];
  const admins = adminIds.length
    ? await db.select({ id: usersTable.id, name: usersTable.name }).from(usersTable).where(inArray(usersTable.id, adminIds))
    : [];
  const adminNames = new Map(admins.map((a) => [a.id, a.name]));

  const recentTasks = [
    ...ownedTasks.map((t) => ({ t, role: "owner" as const })),
    ...executedTasks.map((t) => ({ t, role: "executor" as const })),
  ]
    .sort((a, b) => b.t.createdAt.getTime() - a.t.createdAt.getTime())
    .slice(0, 12)
    .map(({ t, role }) => ({
      id: t.id,
      title: t.title,
      status: t.status,
      priceTenge: t.priceTenge,
      role,
      createdAt: t.createdAt.toISOString(),
    }));

  res.json({
    user: serializeAdminUser(user),
    stats: {
      tasksOwned: ownedRow?.n ?? 0,
      tasksExecuted: executedRow?.n ?? 0,
      offersMade: offersRow?.n ?? 0,
      reviewsReceived: reviewsRow?.n ?? 0,
    },
    recentTransactions: transactions.map(serializeWalletTx),
    recentTasks,
    actions: actions.map((a) => ({
      id: a.id,
      kind: a.kind,
      details: a.details ?? null,
      adminId: a.adminId,
      adminName: adminNames.get(a.adminId) ?? "—",
      createdAt: a.createdAt.toISOString(),
    })),
  });
});

async function loadTarget(id: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  return user ?? null;
}

router.post("/admin/users/:id/block", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const actorId = getActorId(req);
  if (id === actorId) {
    res.status(400).json({ error: "Нельзя заблокировать собственный аккаунт" });
    return;
  }
  const user = await loadTarget(id);
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  if (user.isAdmin) {
    res.status(400).json({ error: "Сначала снимите права администратора" });
    return;
  }
  const body = (req.body ?? {}) as Record<string, unknown>;
  const reason =
    typeof body["reason"] === "string" && body["reason"].trim()
      ? body["reason"].trim().slice(0, 300)
      : null;

  const [updated] = await db
    .update(usersTable)
    .set({ blockedAt: new Date(), blockedReason: reason })
    .where(eq(usersTable.id, id))
    .returning();
  await logAdminAction(actorId, id, "user_block", reason ?? undefined);
  res.json(serializeAdminUser(updated!));
});

router.post("/admin/users/:id/unblock", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const user = await loadTarget(id);
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({ blockedAt: null, blockedReason: null })
    .where(eq(usersTable.id, id))
    .returning();
  await logAdminAction(getActorId(req), id, "user_unblock");
  res.json(serializeAdminUser(updated!));
});

router.post("/admin/users/:id/verify-email", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const user = await loadTarget(id);
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  if (!user.email) {
    res.status(400).json({ error: "У пользователя не указан email" });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({
      emailVerifiedAt: user.emailVerifiedAt ?? new Date(),
      emailVerificationTokenHash: null,
      emailVerificationExpiresAt: null,
    })
    .where(eq(usersTable.id, id))
    .returning();
  await logAdminAction(getActorId(req), id, "user_verify_email", "Подтверждён вручную");
  res.json(serializeAdminUser(updated!));
});

router.post("/admin/users/:id/resend-verification", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const user = await loadTarget(id);
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  if (!user.email) {
    res.status(400).json({ error: "У пользователя не указан email" });
    return;
  }
  if (user.emailVerifiedAt) {
    res.status(400).json({ error: "Email уже подтверждён" });
    return;
  }
  const verification = createEmailVerificationToken();
  await db
    .update(usersTable)
    .set({
      emailVerificationTokenHash: verification.tokenHash,
      emailVerificationExpiresAt: verification.expiresAt,
    })
    .where(eq(usersTable.id, id));
  try {
    await sendVerificationEmail(user.email, user.name, verification.token);
  } catch (err) {
    logger.error({ err, userId: id }, "Admin resend verification failed");
    res.status(503).json({ error: "Письмо не отправилось. Проверьте настройки почты или подтвердите email вручную." });
    return;
  }
  await logAdminAction(getActorId(req), id, "user_resend_verification", user.email);
  res.json(serializeAdminUser((await loadTarget(id))!));
});

router.post("/admin/users/:id/unlink-telegram", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const user = await loadTarget(id);
  if (!user) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  const [updated] = await db
    .update(usersTable)
    .set({ telegramChatId: null, telegramLinkToken: null })
    .where(eq(usersTable.id, id))
    .returning();
  await logAdminAction(getActorId(req), id, "user_unlink_telegram");
  res.json(serializeAdminUser(updated!));
});

router.patch("/admin/users/:id", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const body = (req.body ?? {}) as Record<string, unknown>;
  const updates: Record<string, unknown> = {};

  if (typeof body["name"] === "string" && body["name"].trim().length >= 2) {
    updates["name"] = body["name"].trim();
  }
  if (typeof body["username"] === "string") {
    const u = body["username"].trim().toLowerCase();
    if (u.length === 0) {
      updates["username"] = null;
    } else if (!/^[a-z0-9_]{3,30}$/.test(u)) {
      res.status(400).json({ error: "Никнейм: только латиница, цифры и _ (3–30 символов)" });
      return;
    } else {
      const [taken] = await db
        .select()
        .from(usersTable)
        .where(and(eq(usersTable.username, u), ne(usersTable.id, id)));
      if (taken) {
        res.status(409).json({ error: "Этот никнейм уже занят" });
        return;
      }
      updates["username"] = u;
    }
  } else if (body["username"] === null) {
    updates["username"] = null;
  }

  if (typeof body["email"] === "string") {
    const e = body["email"].trim().toLowerCase() || null;
    if (e) {
      const [taken] = await db
        .select()
        .from(usersTable)
        .where(and(eq(usersTable.email, e), ne(usersTable.id, id)));
      if (taken) {
        res.status(409).json({ error: "Этот email уже используется" });
        return;
      }
    }
    updates["email"] = e;
  } else if (body["email"] === null) {
    updates["email"] = null;
  }

  if (typeof body["phone"] === "string") {
    const p = body["phone"].trim() || null;
    if (p) {
      const [taken] = await db
        .select()
        .from(usersTable)
        .where(and(eq(usersTable.phone, p), ne(usersTable.id, id)));
      if (taken) {
        res.status(409).json({ error: "Этот телефон уже используется" });
        return;
      }
    }
    updates["phone"] = p;
  } else if (body["phone"] === null) {
    updates["phone"] = null;
  }

  if (typeof body["addressLine"] === "string") {
    updates["addressLine"] = body["addressLine"].trim() || null;
  } else if (body["addressLine"] === null) {
    updates["addressLine"] = null;
  }

  if (typeof body["bio"] === "string") {
    updates["bio"] = body["bio"].trim() || null;
  } else if (body["bio"] === null) {
    updates["bio"] = null;
  }

  if (typeof body["isAdmin"] === "boolean") {
    const actorId = getActorId(req);
    if (id === actorId && body["isAdmin"] === false) {
      res.status(400).json({ error: "Нельзя снять права администратора с самого себя" });
      return;
    }
    updates["isAdmin"] = body["isAdmin"];
  }

  if (typeof body["password"] === "string") {
    const pwd = body["password"];
    if (pwd.length < 6) {
      res.status(400).json({ error: "Новый пароль должен быть не короче 6 символов" });
      return;
    }
    const bcrypt = await import("bcryptjs");
    updates["passwordHash"] = await bcrypt.default.hash(pwd, 10);
  }

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: "Нет данных для обновления" });
    return;
  }

  const [before] = await db.select().from(usersTable).where(eq(usersTable.id, id));
  if (!before) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }

  // Смена email сбрасывает подтверждение: новый адрес нужно подтвердить заново
  if ("email" in updates && updates["email"] !== before.email) {
    updates["emailVerifiedAt"] = null;
  }

  await db.update(usersTable).set(updates).where(eq(usersTable.id, id));
  const [user] = await db.select().from(usersTable).where(eq(usersTable.id, id));

  const actorId = getActorId(req);
  const changed = Object.keys(updates).filter(
    (k) => !["passwordHash", "isAdmin", "emailVerifiedAt"].includes(k),
  );
  if (changed.length > 0) {
    await logAdminAction(actorId, id, "user_update", changed.join(", "));
  }
  if ("passwordHash" in updates) {
    await logAdminAction(actorId, id, "user_password_reset");
  }
  if ("isAdmin" in updates && updates["isAdmin"] !== before.isAdmin) {
    await logAdminAction(
      actorId,
      id,
      updates["isAdmin"] ? "user_make_admin" : "user_remove_admin",
    );
  }
  res.json(serializeAdminUser(user!));
});

router.delete("/admin/users/:id", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const actorId = getActorId(req);
  if (id === actorId) {
    res.status(400).json({ error: "Нельзя удалить собственный аккаунт через панель администратора" });
    return;
  }
  const target = await loadTarget(id);
  if (!target) {
    res.status(404).json({ error: "Пользователь не найден" });
    return;
  }
  await db.update(tasksTable).set({ status: "cancelled" }).where(eq(tasksTable.ownerId, id));
  await db.delete(usersTable).where(eq(usersTable.id, id));
  await logAdminAction(actorId, null, "user_delete", `${target.name} (${target.email ?? target.phone ?? id})`);
  res.json({ ok: true });
});

router.get("/admin/tasks", async (req, res): Promise<void> => {
  const status = typeof req.query.status === "string" ? req.query.status : "";
  const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

  let query = db
    .select()
    .from(tasksTable)
    .orderBy(desc(tasksTable.createdAt))
    .$dynamic();

  if (status) {
    query = query.where(eq(tasksTable.status, status));
  }
  if (search) {
    query = query.where(ilike(tasksTable.title, `%${search}%`));
  }

  const rows = await query.limit(200);

  const ownerIds = [...new Set(rows.map((r) => r.ownerId))];
  const executorIds = [...new Set(rows.map((r) => r.executorId).filter(Boolean) as string[])];
  const allIds = [...new Set([...ownerIds, ...executorIds])];

  const users =
    allIds.length > 0
      ? await db.select().from(usersTable).where(
          or(...allIds.map((uid) => eq(usersTable.id, uid)))!,
        )
      : [];
  const userMap = new Map(users.map((u) => [u.id, u]));

  const serialized = rows.map((t) => {
    const owner = userMap.get(t.ownerId);
    const executor = t.executorId ? userMap.get(t.executorId) ?? null : null;
    if (!owner) return null;
    return serializeTask(t, owner, executor ?? null, 0, viewerOf(res));
  }).filter(Boolean);

  res.json(serialized);
});

router.delete("/admin/tasks/:id", async (req, res): Promise<void> => {
  const id = String(req.params.id);
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, id));
  if (!task) {
    res.status(404).json({ error: "Задание не найдено" });
    return;
  }
  await db.update(tasksTable).set({ status: "cancelled" }).where(eq(tasksTable.id, id));
  res.json({ ok: true });
});

export default router;
