import { burgers, sodas } from "./menu";

export const tables = [
  { id: "W1", seats: 4, zone: "Window booth" },
  { id: "W2", seats: 4, zone: "Window booth" },
  { id: "W3", seats: 6, zone: "Window booth" },
  { id: "T1", seats: 2, zone: "Center table" },
  { id: "T2", seats: 2, zone: "Center table" },
  { id: "T3", seats: 4, zone: "Center table" },
  { id: "B1", seats: 4, zone: "Wall booth" },
  { id: "B2", seats: 6, zone: "Wall booth" },
  { id: "B3", seats: 8, zone: "Wall booth" },
] as const;

export const sodaId = (index: number) =>
  ["classic-cola", "cherry-cola", "lemon-lime"][index];
export const catalog: {
  id: string;
  name: string;
  price: number;
  image?: string;
}[] = [
  ...burgers.map((b) => ({
    id: b.id,
    name: b.title.join(" "),
    price: b.price,
    image: "/images/" + b.id + ".webp",
  })),
  ...sodas.map(([name], index) => ({ id: sodaId(index), name, price: 3 })),
];

export type ReservationRecord = {
  code: string;
  tableId: string;
  date: string;
  time: string;
  guests: number;
  name: string;
  phone: string;
  totalCents: number;
  items: { id: string; name: string; unitCents: number; quantity: number }[];
  status: "confirmed" | "seated" | "completed" | "cancelled";
  orderStatus:
    "none" | "received" | "preparing" | "ready" | "served" | "cancelled";
};

export const hours = Array.from(
  { length: 21 },
  (_, i) => String(11 + Math.floor(i / 2)) + ":" + (i % 2 ? "30" : "00"),
);
export function displayTime(time: string) {
  const [hour, minutes] = time.split(":");
  return (+hour % 12 || 12) + ":" + minutes + (+hour >= 12 ? " PM" : " AM");
}
const ct = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function texasTime(when = new Date()) {
  const parts = ct.formatToParts(when);
  const get = (key: string) => parts.find((p) => p.type === key)!.value;
  return {
    date: [get("year"), get("month"), get("day")].join("-"),
    time: get("hour") + ":" + get("minute"),
  };
}
export function addDays(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const money = (cents: number) => "$" + (cents / 100).toFixed(2);

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const settings: RequestInit = {
    cache: "no-store",
    credentials: "same-origin",
    signal: AbortSignal.timeout(18000),
  };
  if (body !== undefined) {
    settings.method = "POST";
    settings.headers = { "content-type": "application/json" };
    settings.body = JSON.stringify(body);
  }
  let result: Response;
  try {
    result = await fetch("/api" + path, settings);
  } catch {
    throw new Error(
      "We couldn’t reach the restaurant. Check your connection and try again.",
    );
  }
  const payload = await result.json().catch(() => null);
  if (!result.ok || !payload)
    throw Object.assign(
      new Error(
        payload?.error ||
          "The restaurant service is unavailable. Please try again.",
      ),
      { status: result.status },
    );
  return payload as T;
}
