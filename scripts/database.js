import { readFile } from "node:fs/promises";
import { pool } from "../src/config/database.js";
const task = process.argv[2];
if (!["schema", "seed"].includes(task)) throw new Error("Use schema ou seed.");
if (!process.env.DATABASE_URL)
  throw new Error("Configure DATABASE_URL antes de executar o script.");
try {
  const sql = await readFile(
    new URL(`../sql/${task}.sql`, import.meta.url),
    "utf8",
  );
  // This is a trusted local SQL script, never user-provided input.
  await pool.query(sql);
  console.log(
    task === "schema" ? "Tabelas criadas." : "Dados fictícios adicionados.",
  );
} catch (error) {
  console.error(
    "Falha na preparação do banco:",
    error.code || "verifique a conexão e o estado do banco",
  );
  process.exitCode = 1;
} finally {
  await pool.end();
}
