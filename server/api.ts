import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {
  ApiError,
  availability,
  bookingsForDay,
  object,
  reserve,
  updateBooking,
} from "./reservations";
import type { Database } from "./database";

const sessionName = "patty_king_staff";
const sessionSeconds = 8 * 60 * 60;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export const MAX_BODY = 12 * 1024;

export interface ApiRequest {
  url: URL;
  method: string;
  body: string;
  client: string;
  cookie?: string;
  origin?: string;
  contentType?: string;
}
export interface ApiResult {
  status: number;
  body: unknown;
  cookie?: string;
}
export type Api = (req: ApiRequest) => Promise<ApiResult>;

// Use the server-side address, never a user-supplied X-Forwarded-For value.
// Storing counters in Postgres keeps the limit shared across Lambda workers.
async function limit(
  db: Database,
  action: string,
  client: string,
  max: number,
) {
  const key = hash(action + ":" + client);
  await db.query("DELETE FROM request_limits WHERE expires_at<=now()");
  const { rows } = await db.query<{ attempts: number }>(
    `
   INSERT INTO request_limits(key,attempts,expires_at) VALUES($1,1,now()+interval '10 minutes')
   ON CONFLICT(key) DO UPDATE SET attempts=request_limits.attempts+1 RETURNING attempts`,
    [key],
  );
  if (rows[0].attempts > max)
    throw new ApiError(
      429,
      "Too many attempts. Please wait ten minutes and try again.",
    );
}
function sessionHash(cookies = "") {
  const pair = cookies
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(sessionName + "="));
  return hash(pair?.slice(sessionName.length + 1) || "");
}

export function createApi(
  db: Database,
  getPassword: () => Promise<string>,
): Api {
  async function dispatch(req: ApiRequest): Promise<ApiResult> {
    const key = req.method + " " + req.url.pathname;
    const params = req.url.searchParams;
    if (req.method === "POST") {
      if (req.origin && req.origin !== req.url.origin)
        throw new ApiError(
          403,
          "Please submit this form on the Patty King website.",
        );
      if (
        req.contentType?.split(";")[0].trim().toLowerCase() !==
        "application/json"
      )
        throw new ApiError(415, "Please send a JSON request.");
      if (Buffer.byteLength(req.body) > MAX_BODY)
        throw new ApiError(413, "Request too large.");
    }
    const body = () => {
      let value: unknown;
      try {
        value = JSON.parse(req.body);
      } catch {
        throw new ApiError(400, "Invalid request.");
      }
      return object(value);
    };
    if (key === "GET /api/availability")
      return { status: 200, body: await availability(db, params) };
    if (key === "POST /api/reservations") {
      await limit(db, "reserve", req.client, 40);
      return { status: 201, body: await reserve(db, body()) };
    }

    const cookie = (value: string) =>
      sessionName +
      "=" +
      value +
      "; Path=/api/admin; HttpOnly; SameSite=Strict; Max-Age=" +
      (value ? sessionSeconds : 0) +
      (req.url.protocol === "https:" ? "; Secure" : "");
    if (key === "POST /api/admin/login") {
      await limit(db, "staff", req.client, 10);
      const { password } = body();
      const expected = await getPassword();
      if (
        !expected ||
        typeof password !== "string" ||
        !timingSafeEqual(
          Buffer.from(hash(password)),
          Buffer.from(hash(expected)),
        )
      )
        throw new ApiError(401, "Check your password.");
      const token = randomBytes(32).toString("hex");
      await db.query(
        "DELETE FROM staff_sessions WHERE expires_at<=now() OR token_hash=$1",
        [sessionHash(req.cookie)],
      );
      await db.query(
        "INSERT INTO staff_sessions(token_hash,expires_at) VALUES($1,now()+$2 * interval '1 second')",
        [hash(token), sessionSeconds],
      );
      return { status: 200, body: { ok: true }, cookie: cookie(token) };
    }
    if (key === "POST /api/admin/logout") {
      await db.query("DELETE FROM staff_sessions WHERE token_hash=$1", [
        sessionHash(req.cookie),
      ]);
      return { status: 200, body: { ok: true }, cookie: cookie("") };
    }
    if (key === "GET /api/admin" || key === "POST /api/admin/update") {
      const session = await db.query(
        "SELECT 1 FROM staff_sessions WHERE token_hash=$1 AND expires_at>now()",
        [sessionHash(req.cookie)],
      );
      if (session.rows.length !== 1) throw new ApiError(401, "Please sign in.");
      return {
        status: 200,
        body:
          req.method === "GET"
            ? await bookingsForDay(db, params)
            : await updateBooking(db, body()),
      };
    }
    throw new ApiError(404, "No such endpoint.");
  }
  return async (req) => {
    try {
      return await dispatch(req);
    } catch (error) {
      if (error instanceof ApiError)
        return { status: error.status, body: { error: error.message } };
      // Avoid recording request bodies, phone numbers, SQL detail or credentials.
      console.error(
        "Booking service failed",
        (error as { code?: string }).code || "unknown",
      );
      return {
        status: 503,
        body: {
          error:
            "The booking service is temporarily unavailable. Please try again.",
        },
      };
    }
  };
}

export const jsonHeaders = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};
