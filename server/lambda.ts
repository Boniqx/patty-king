import type {
  APIGatewayProxyEventV2,
  APIGatewayProxyStructuredResultV2,
} from "aws-lambda";
import {
  SecretsManagerClient,
  GetSecretValueCommand,
} from "@aws-sdk/client-secrets-manager";
import { Pool, Client } from "pg";
import { postgres, schema, grants } from "./database";
import { createApi, jsonHeaders, type Api } from "./api";
import { asset } from "./assets";

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error("Missing configuration: " + name);
  return value;
}
const secrets = new SecretsManagerClient({});
async function secret(key: string) {
  const response = await secrets.send(
    new GetSecretValueCommand({ SecretId: env(key) }),
  );
  if (!response.SecretString) throw new Error("Missing secret value.");
  return response.SecretString;
}
function config() {
  return {
    host: env("PGHOST"),
    database: env("PGDATABASE"),
    port: 5432,
    ssl: { rejectUnauthorized: true },
    connectionTimeoutMillis: 6500,
  };
}

let service: Api | undefined;
function backend() {
  if (!service) {
    const pool = new Pool({
      ...config(),
      user: "pk_service",
      password: () => secret("APP_DB_SECRET_ARN"),
      max: 1,
      idleTimeoutMillis: 60000,
    });
    pool.on("error", (err) =>
      console.error("Idle database connection closed", err.name),
    );
    service = createApi(postgres(pool), () => secret("STAFF_SECRET_ARN"));
  }
  return service;
}

export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const { http, domainName } = event.requestContext;
  const path = event.rawPath;
  if (!path.startsWith("/api/")) {
    if (!["HEAD", "GET"].includes(http.method)) return { statusCode: 405 };
    const file = await asset(path, event.headers.range);
    if (!file) return { statusCode: 404, body: "Not found" };
    return {
      statusCode: file.status,
      headers: file.headers,
      isBase64Encoded: true,
      body: http.method === "HEAD" ? "" : file.data.toString("base64"),
    };
  }
  const response = await backend()({
    url: new URL("https://" + domainName + path + "?" + event.rawQueryString),
    method: http.method,
    contentType: event.headers["content-type"],
    cookie: event.cookies?.join("; ") || event.headers.cookie,
    origin: event.headers.origin,
    client: http.sourceIp,
    body: event.isBase64Encoded
      ? Buffer.from(event.body || "", "base64").toString()
      : event.body || "",
  });
  return {
    statusCode: response.status,
    headers: jsonHeaders,
    body: JSON.stringify(response.body),
    ...(response.cookie ? { cookies: [response.cookie] } : {}),
  };
}

// Only the separately invoked migration function can fetch the master secret.
// The HTTP role cannot execute migrations or change the schema.
export async function migrate() {
  const [master, appPassword] = await Promise.all([
    secret("MASTER_SECRET_ARN"),
    secret("APP_DB_SECRET_ARN"),
  ]);
  const { username, password } = JSON.parse(master);
  if (!/^[A-Za-z0-9]{32,64}$/.test(appPassword))
    throw new Error("Invalid generated database password format");
  const db = new Client({ ...config(), user: username, password });
  await db.connect();
  try {
    await db.query("BEGIN");
    await db.query("SELECT pg_advisory_xact_lock(723431)");
    const role = await db.query(
      "SELECT 1 FROM pg_roles WHERE rolname='pk_service'",
    );
    if (!role.rows.length) await db.query("CREATE ROLE pk_service LOGIN");
    await db.query(
      "ALTER ROLE pk_service LOGIN PASSWORD '" + appPassword + "'",
    );
    await db.query(schema);
    await db.query(grants);
    await db.query("COMMIT");
    return { ok: true };
  } catch {
    await db.query("ROLLBACK");
    throw new Error("Could not prepare the booking database.");
  } finally {
    await db.end();
  }
}
