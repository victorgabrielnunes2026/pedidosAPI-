import express from "express";
import swaggerUi from "swagger-ui-express";
import { fileURLToPath } from "node:url";
import clients from "./routes/clients.js";
import products from "./routes/products.js";
import orders from "./routes/orders.js";
import { errorHandler, AppError } from "./errors.js";
import { pool } from "./config/database.js";
import { specification } from "./docs/openapi.js";

export const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "100kb" }));
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", banco: "conectado" });
  } catch {
    throw new AppError(503, "Banco de dados indisponível.");
  }
});
app.get("/api-docs.json", (req, res) => res.json(specification));
app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(specification, {
    customSiteTitle: "PedidosAPI · Documentação",
    swaggerOptions: { persistAuthorization: false },
  }),
);
app.use("/api/clientes", clients);
app.use("/api/produtos", products);
app.use("/api/pedidos", orders);
app.use(express.static(fileURLToPath(new URL("../public", import.meta.url))));
app.use((req, res, next) => next(new AppError(404, "Rota não encontrada.")));
app.use(errorHandler);
