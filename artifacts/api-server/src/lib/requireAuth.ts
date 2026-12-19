import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { clearSessionCookie } from "./sessionCookie";
import type { Viewer } from "./serializers";

/**
 * Пускает только пользователей с валидной подписанной cookie, чей аккаунт
 * существует и не заблокирован (проверка по БД на каждый запрос, чтобы
 * блокировка и удаление действовали сразу, а не после истечения сессии).
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const uid = (req.signedCookies as Record<string, unknown> | undefined)?.["uid"];
  if (typeof uid !== "string" || uid.length === 0) {
    res.status(401).json({ error: "Требуется авторизация" });
    return;
  }

  const [user] = await db
    .select({ id: usersTable.id, isAdmin: usersTable.isAdmin, blockedAt: usersTable.blockedAt, blockedReason: usersTable.blockedReason })
    .from(usersTable)
    .where(eq(usersTable.id, uid));

  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: "Требуется авторизация" });
    return;
  }
  if (user.blockedAt) {
    res.status(403).json({
      error: "Аккаунт заблокирован администратором",
      blocked: true,
      reason: user.blockedReason ?? null,
    });
    return;
  }
  res.locals["viewer"] = { id: user.id, isAdmin: user.isAdmin } satisfies Viewer;
  next();
}
