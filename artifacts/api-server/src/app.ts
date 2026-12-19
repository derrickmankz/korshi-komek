import path from "node:path";
import { existsSync } from "node:fs";
import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const isProduction = process.env["NODE_ENV"] === "production";

const sessionSecret = process.env["SESSION_SECRET"];
if (!sessionSecret && isProduction) {
  throw new Error("SESSION_SECRET must be set in production");
}

const app: Express = express();

// За прокси Railway: нужно для secure-cookie и корректного протокола
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

// Фронтенд раздаётся с того же домена, поэтому CORS нужен только если
// заданы дополнительные источники (через запятую) в CORS_ORIGINS.
const allowedOrigins = (process.env["CORS_ORIGINS"] ?? "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  cors({
    credentials: true,
    origin: allowedOrigins.length > 0 ? allowedOrigins : false,
  }),
);
app.use(cookieParser(sessionSecret ?? "dev-session-secret"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use("/api", router);

// Статический фронтенд (собранный Vite) + SPA-fallback
const staticDir =
  process.env["STATIC_DIR"] ??
  path.resolve(process.cwd(), "artifacts/neighbor-helper/dist/public");
if (existsSync(staticDir)) {
  app.use(express.static(staticDir, { index: false, maxAge: "1h" }));
  app.get(/^(?!\/api(\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(staticDir, "index.html"));
  });
  logger.info({ staticDir }, "Serving frontend");
}

export default app;
