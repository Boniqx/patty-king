import type { Pool, PoolClient } from "pg";
import type { PGlite } from "@electric-sql/pglite";

export interface Sql {
  query<T = Record<string, unknown>>(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: T[] }>;
}
export interface Database extends Sql {
  transaction<T>(run: (tx: Sql) => Promise<T>): Promise<T>;
}

export function embedded(db: PGlite): Database {
  return {
    query: (sql, params) => db.query(sql, params),
    transaction: (run) => db.transaction((tx) => run(tx)),
  };
}
export function postgres(pool: Pool): Database {
  const adapter = (db: Pool | PoolClient): Sql => ({
    async query<T>(sql: string, params?: unknown[]) {
      return { rows: (await db.query(sql, params)).rows as T[] };
    },
  });
  return {
    ...adapter(pool),
    async transaction(run) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await run(adapter(client));
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

// One primary-key claim per occupied half hour. The unique index arbitrates
// simultaneous writes even when different Lambda instances saw the table free.
export const schema = `
CREATE TABLE IF NOT EXISTS bookings (
  code text PRIMARY KEY,
  request_id uuid UNIQUE NOT NULL,
  request_hash text NOT NULL,
  service_date date NOT NULL,
  start_time time NOT NULL,
  table_id text NOT NULL,
  guests smallint NOT NULL CHECK(guests BETWEEN 1 AND 8),
  guest_name varchar(60) NOT NULL,
  phone varchar(32) NOT NULL,
  items jsonb NOT NULL CHECK(jsonb_typeof(items)='array'),
  total_cents integer NOT NULL CHECK(total_cents>=0),
  status text NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','seated','completed','cancelled')),
  order_status text NOT NULL CHECK(order_status IN ('none','received','preparing','ready','served','cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_service_idx ON bookings(service_date,start_time);
CREATE TABLE IF NOT EXISTS table_slots (
  service_date date NOT NULL,
  slot smallint NOT NULL,
  table_id text NOT NULL,
  code text NOT NULL REFERENCES bookings(code),
  PRIMARY KEY (service_date,slot,table_id)
);
CREATE INDEX IF NOT EXISTS slots_by_code ON table_slots(code);
CREATE TABLE IF NOT EXISTS staff_sessions (
  token_hash text PRIMARY KEY,
  expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS request_limits (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  expires_at timestamptz NOT NULL
);
`;

// Applied after creating pk_service, and exercised under SET ROLE in tests.
export const grants = `
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    GRANT USAGE ON SCHEMA public TO pk_service;
    GRANT INSERT,SELECT ON bookings TO pk_service;
    GRANT UPDATE(status,order_status,updated_at) ON bookings TO pk_service;
    GRANT INSERT,SELECT,DELETE ON table_slots,staff_sessions TO pk_service;
    GRANT INSERT,SELECT,UPDATE,DELETE ON request_limits TO pk_service;
   `;
