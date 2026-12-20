import { fileURLToPath } from "node:url";
import cookieParser from "cookie-parser";
import express from "express";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { authRouter } from "./auth/auth.router.ts";
import { logger } from "./logger.ts";
import { mediaRouter } from "./media/media.router.ts";
import { errorHandler } from "./middleware/error-handler.ts";
import { notFound } from "./middleware/not-found.ts";

export const app = express();

app.use(
  pinoHttp({
    logger,
    customLogLevel: (_req, res, err) =>
      err !== undefined || res.statusCode >= 500 ? "error" : "info",
    serializers: {
      req: (req: { method: string; url: string }) => ({
        method: req.method,
        url: req.url,
      }),
      res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
    },
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use("/auth", authRouter);
app.use("/media", mediaRouter);

const openApiPath = fileURLToPath(
  new URL("../docs/openapi.yaml", import.meta.url),
);
app.get("/docs/openapi.yaml", (_req, res) => {
  res.type("application/yaml").sendFile(openApiPath);
});
app.use(
  "/docs",
  swaggerUi.serve,
  swaggerUi.setup(undefined, {
    swaggerOptions: { url: "/docs/openapi.yaml" },
  }),
);

app.use(notFound);
app.use(errorHandler);
