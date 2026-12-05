import "dotenv/config";
import { app } from "./app.js";
import { pool } from "./config/database.js";
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("PORT deve ser uma porta válida.");
if (!process.env.DATABASE_URL)
  throw new Error("Configure DATABASE_URL no ambiente ou no arquivo .env.");
const server = app.listen(port, "0.0.0.0", () =>
  console.log(
    `PedidosAPI disponível na porta ${port}. Documentação: /api-docs`,
  ),
);
server.on("error", () => {
  console.error("Não foi possível iniciar o servidor HTTP.");
  process.exitCode = 1;
  pool.end();
});
for (const signal of ["SIGTERM", "SIGINT"])
  process.on(signal, () => {
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  });
