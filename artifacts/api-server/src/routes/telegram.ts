import { Router, type IRouter } from "express";
import {
  handleWebhookUpdate,
  isValidWebhookSecret,
  type TelegramUpdate,
} from "../lib/telegram";

const router: IRouter = Router();

// Telegram присылает обновления сюда в webhook-режиме.
// Подлинность проверяется секретом из заголовка X-Telegram-Bot-Api-Secret-Token.
router.post("/telegram/webhook", (req, res): void => {
  if (!isValidWebhookSecret(req.header("x-telegram-bot-api-secret-token"))) {
    res.status(401).json({ error: "unauthorized" });
    return;
  }
  // Отвечаем сразу, чтобы Telegram не повторял доставку; обработка идёт в фоне
  res.status(200).json({ ok: true });
  void handleWebhookUpdate(req.body as TelegramUpdate);
});

export default router;
