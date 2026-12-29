import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { readlinkSync, symlinkSync, unlinkSync } from "node:fs";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { resolve, join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { createApi, jsonHeaders, MAX_BODY } from "./api";
import { embedded, schema } from "./database";
import { asset } from "./assets";

// A PGlite data directory may only be mounted by one local server at a time.
// A symlink publishes the owner PID in a single atomic filesystem operation.
function claimStore(root: string) {
  const lock = join(root, "server.lock");
  const pid = String(process.pid);
  try {
    symlinkSync(pid, lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const owner = readlinkSync(lock);
    if (!/^[1-9][0-9]*$/.test(owner))
      throw new Error("Invalid store lock at " + lock);
    try {
      process.kill(Number(owner), 0);
      throw new Error(
        "The Patty King database is in use. Open the running site, or stop it before restarting.",
      );
    } catch (check) {
      if ((check as NodeJS.ErrnoException).code !== "ESRCH") throw check;
      if (readlinkSync(lock) !== owner)
        throw new Error("Another server is starting.");
      unlinkSync(lock);
      symlinkSync(pid, lock);
    }
  }
  process.once("exit", () => {
    try {
      if (readlinkSync(lock) === pid) unlinkSync(lock);
    } catch {
      /* A stale lock can be recovered on restart. */
    }
  });
}

async function run() {
  const { values } = parseArgs({
    options: {
      hostname: { type: "string", default: "127.0.0.1" },
      port: { type: "string", short: "p", default: process.env.PORT || "3177" },
      dev: { type: "boolean" },
      open: { type: "boolean" },
    },
  });
  const port = Number(values.port),
    hostname = values.hostname!;
  if (!["127.0.0.1", "localhost"].includes(hostname))
    throw new Error("The local booking server is loopback-only.");
  const root = resolve(process.env.PK_DATA_DIR || ".patty-king");
  await mkdir(root, { recursive: true, mode: 0o700 });
  claimStore(root);
  const keyFile = join(root, "staff-password.txt");
  try {
    await writeFile(keyFile, randomBytes(18).toString("base64url") + "\n", {
      mode: 0o600,
      flag: "wx",
    });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
  }
  const db = new PGlite(join(root, "postgres"));
  await db.exec(schema);
  const api = createApi(embedded(db), async () =>
    (await readFile(keyFile, "utf8")).trim(),
  );
  const nextApp = values.dev
    ? (await import("next")).default({
        dev: true,
        webpack: true,
        hostname,
        port,
      })
    : null;
  if (nextApp) await nextApp.prepare();
  const render = nextApp?.getRequestHandler();
  const server = createServer(async (req, res) => {
    try {
      const host = req.headers.host;
      if (!["localhost:" + port, "127.0.0.1:" + port].includes(host || "")) {
        res.writeHead(403).end();
        return;
      }
      const origin = "http://" + host;
      const url = new URL(req.url || "/", origin);
      if (url.origin !== origin) {
        res.writeHead(400).end();
        return;
      }
      if (url.pathname.startsWith("/api/")) {
        const chunks: Buffer[] = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY) {
            res
              .writeHead(413, jsonHeaders)
              .end(JSON.stringify({ error: "Request too large." }));
            return;
          }
          chunks.push(chunk);
        }
        const out = await api({
          url,
          method: req.method || "GET",
          cookie: req.headers.cookie,
          contentType: req.headers["content-type"],
          origin: req.headers.origin,
          body: Buffer.concat(chunks).toString(),
          client: req.socket.remoteAddress || "local",
        });
        if (out.cookie) res.setHeader("Set-Cookie", out.cookie);
        res.writeHead(out.status, jsonHeaders).end(JSON.stringify(out.body));
        return;
      }
      if (render) {
        await render(req, res);
        return;
      }
      const file = await asset(url.pathname, req.headers.range);
      if (!file) {
        res.writeHead(404).end("Not found");
        return;
      }
      res
        .writeHead(file.status, {
          ...file.headers,
          "Content-Length": file.data.length,
        })
        .end(req.method === "HEAD" ? undefined : file.data);
    } catch {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    }
  });
  server.listen(port, hostname, () => {
    const url = "http://" + hostname + ":" + port + "/";
    console.log(
      "Patty King running at " + url + " — staff password in " + keyFile,
    );
    if (values.open && process.platform === "darwin")
      execFile("/usr/bin/open", [url], (error) => {
        if (error) console.log("Open " + url + " in your browser.");
      });
  });
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    server.closeAllConnections();
    server.close();
    await db.close();
    await nextApp?.close();
    process.exit(0);
  }
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
