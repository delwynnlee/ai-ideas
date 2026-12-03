// Loopback development uses SQLite. The production Worker trusts only Sites' identity header.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { PassThrough, Readable } from "node:stream";
import { handleApi } from "../src/server/api.js";

export function localDatabase(file = ":memory:") {
  const sql = new DatabaseSync(file);
  sql.exec(
    "CREATE TABLE IF NOT EXISTS local_migrations (name TEXT PRIMARY KEY)",
  );
  for (const filename of readdirSync(new URL("../drizzle/", import.meta.url))
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (
      sql.prepare("SELECT 1 FROM local_migrations WHERE name=?").get(filename)
    )
      continue;
    sql.exec("BEGIN");
    try {
      sql.exec(
        readFileSync(
          new URL("../drizzle/" + filename, import.meta.url),
          "utf8",
        ),
      );
      sql.prepare("INSERT INTO local_migrations VALUES (?)").run(filename);
      sql.exec("COMMIT");
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  }
  return {
    prepare(query) {
      return {
        bind(...args) {
          const stmt = sql.prepare(query);
          return {
            all: () => ({ results: stmt.all(...args) }),
            first: () => stmt.get(...args),
            run: () => ({
              meta: { changes: Number(stmt.run(...args).changes) },
            }),
          };
        },
      };
    },
    async batch(stmts) {
      sql.exec("BEGIN");
      try {
        const result = stmts.map((s) => s.run());
        sql.exec("COMMIT");
        return result;
      } catch (e) {
        sql.exec("ROLLBACK");
        throw e;
      }
    },
    close: () => sql.close(),
  };
}

export function apiPlugin() {
  return {
    name: "sparkfile-local-api",
    configureServer(server) {
      mkdirSync(".local", { recursive: true });
      const db = localDatabase(".local/sparkfile.sqlite");
      server.httpServer?.once("close", () => db.close());
      server.middlewares.use(async (req, res, next) => {
        if (!req.url.startsWith("/api/") && req.url !== "/mcp") return next();
        try {
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers))
            if (v) headers.set(k, Array.isArray(v) ? v.join(",") : v);
          headers.set("oai-authenticated-user-id", "local-workspace");
          const address = new URL(
            req.url,
            "http://" + (req.headers.host || "localhost"),
          );
          // Proxies terminate HTTPS before forwarding. Keep the browser's origin check meaningful.
          const origin = headers.get("origin");
          if (origin && new URL(origin).host === address.host)
            address.protocol = new URL(origin).protocol;
          const body = ["GET", "HEAD"].includes(req.method)
            ? undefined
            : Readable.toWeb(req.pipe(new PassThrough()));
          const request = new Request(address, {
            method: req.method,
            headers,
            body,
            duplex: "half",
          });
          const reply = await handleApi(request, {
            DB: db,
            ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY,
            CLAUDE_MODEL: process.env.CLAUDE_MODEL,
          });
          res.writeHead(reply.status, Object.fromEntries(reply.headers));
          res.end(Buffer.from(await reply.arrayBuffer()));
        } catch {
          res.writeHead(500);
          res.end("Local API unavailable");
        }
      });
    },
  };
}
