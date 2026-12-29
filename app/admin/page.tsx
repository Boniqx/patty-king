"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  EyeOff,
  LockKeyhole,
  LogOut,
  Phone,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { Logo } from "../logo";
import {
  addDays,
  api,
  displayTime,
  money,
  tables,
  texasTime,
  type ReservationRecord,
} from "../booking";
import "./admin.css";

type Booking = ReservationRecord;
type Change =
  { status: Booking["status"] } | { orderStatus: Booking["orderStatus"] };
const bookingLabels = {
  confirmed: "Confirmed",
  seated: "Seated",
  completed: "Completed",
  cancelled: "Cancelled",
};
const orderLabels = {
  received: "Received",
  preparing: "Preparing",
  ready: "Ready",
  served: "Served",
  cancelled: "Cancelled",
};
const actions = {
  received: { label: "Start prep", next: "preparing" },
  preparing: { label: "Mark ready", next: "ready" },
  ready: { label: "Mark served", next: "served" },
} as const;

function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Couldn’t reach the restaurant. Please try again.";
}
function statusCode(error: unknown) {
  return (error as { status?: number } | null)?.status;
}

function Brand() {
  return (
    <a className="staff-logo" aria-label="Patty King home" href="/">
      <Logo />
    </a>
  );
}

function StaffLogin({
  onLogin,
  notice,
}: {
  onLogin: () => void;
  notice: string;
}) {
  const [visible, setVisible] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const password = new FormData(event.currentTarget).get("password");
    setWorking(true);
    setError("");
    try {
      await api("/admin/login", { password });
      onLogin();
    } catch (e) {
      setError(
        statusCode(e) === 401
          ? "That password didn’t match. Please try again."
          : message(e),
      );
    } finally {
      setWorking(false);
    }
  }
  return (
    <div className="staff-signin">
      <div className="staff-scene">
        <Brand />
      </div>
      <div className="staff-signin-pane">
        <form onSubmit={submit}>
          <p className="staff-eyebrow">
            <LockKeyhole size={15} /> Restaurant staff
          </p>
          <h1>Staff sign in</h1>
          <p>Manage table reservations and kitchen orders.</p>
          <label htmlFor="staff-password">Password</label>
          <div className="staff-password">
            <input
              name="password"
              id="staff-password"
              type={visible ? "text" : "password"}
              required
              autoComplete="current-password"
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => setVisible((v) => !v)}
            >
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          </div>
          {(error || notice) && (
            <p role="alert" className="staff-alert">
              {error || notice}
            </p>
          )}
          <button className="staff-action" type="submit" disabled={working}>
            {working ? "Signing in…" : "Sign in"}
            <ArrowRight size={18} />
          </button>
          <a className="staff-return" href="/">
            <ArrowLeft size={16} />
            Back to Patty King
          </a>
        </form>
      </div>
    </div>
  );
}

function Status({
  status,
}: {
  status: Booking["status"] | Booking["orderStatus"];
}) {
  if (status === "none") return null;
  return (
    <span className="staff-status" data-status={status}>
      {{ ...bookingLabels, ...orderLabels }[status]}
    </span>
  );
}

function PhoneLink({ phone }: { phone: string }) {
  return (
    <a className="staff-phone" href={"tel:" + phone.replace(/[^+0-9]/g, "")}>
      <Phone size={13} />
      {phone}
    </a>
  );
}

function Items({ record }: { record: Booking }) {
  return (
    <div className="staff-items">
      <ul>
        {record.items.map((item) => (
          <li key={item.id}>
            <b>{item.quantity}×</b>
            <span>{item.name}</span>
            <span>{money(item.unitCents * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <div>
        <strong>Order total</strong>
        <strong>{money(record.totalCents)}</strong>
      </div>
    </div>
  );
}

type ServiceProps = {
  records: Booking[];
  busy: boolean;
  save: (record: Booking, change: Change) => void;
};

function Reservations({
  records,
  busy,
  save,
  onCancel,
}: ServiceProps & { onCancel: (record: Booking) => void }) {
  return (
    <table className="staff-bookings" aria-label="Reservations">
      <thead>
        <tr>
          <th>Time (CT)</th>
          <th>Guest</th>
          <th>Table</th>
          <th>Reservation</th>
          <th>Preorder</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {records.map((record) => {
          const { code, tableId, time, guests, name, status, phone } = record;
          return (
            <tr key={code} data-code={code}>
              <td>
                <strong>{displayTime(time)}</strong>
                <small>
                  {guests} {guests === 1 ? "guest" : "guests"}
                </small>
              </td>
              <td>
                <strong>{name}</strong>
                <PhoneLink phone={phone} />
              </td>
              <td>
                <strong>Table {tableId}</strong>
                <small>{tables.find((t) => t.id === tableId)?.zone}</small>
              </td>
              <td>
                <Status status={status} />
                <small>{code}</small>
              </td>
              <td>
                {record.items.length ? (
                  <details>
                    <summary>
                      {money(record.totalCents)}
                      <span className="sr"> order details</span>
                    </summary>
                    <Status status={record.orderStatus} />
                    <Items record={record} />
                  </details>
                ) : (
                  <span className="staff-muted">No preorder</span>
                )}
              </td>
              <td>
                <div className="staff-change">
                  {status === "confirmed" && (
                    <>
                      <button
                        className="staff-action"
                        disabled={busy}
                        onClick={() => save(record, { status: "seated" })}
                      >
                        Seat party
                      </button>
                      <button
                        className="staff-cancel"
                        disabled={busy}
                        onClick={() => onCancel(record)}
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {status === "seated" && (
                    <button
                      className="staff-action"
                      disabled={busy}
                      onClick={() => save(record, { status: "completed" })}
                    >
                      Finish
                    </button>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Kitchen({ records, busy, save }: ServiceProps) {
  return (
    <div className="staff-tickets">
      {records.map((record) => {
        const { orderStatus, status, code } = record;
        const step =
          orderStatus === "received" ||
          orderStatus === "preparing" ||
          orderStatus === "ready"
            ? actions[orderStatus]
            : null;
        return (
          <article key={code} className="staff-ticket" data-code={code}>
            <div className="staff-ticket-head">
              <h2>Table {record.tableId}</h2>
              <Status status={orderStatus} />
            </div>
            <strong>
              {displayTime(record.time)} CT · {record.name}
            </strong>
            <small>
              {code} · {record.guests}{" "}
              {record.guests === 1 ? "guest" : "guests"} ·{" "}
              {bookingLabels[status]}
            </small>
            <Items record={record} />
            {step && (status === "confirmed" || status === "seated") && (
              <button
                className="staff-action"
                disabled={busy}
                onClick={() => save(record, { orderStatus: step.next })}
              >
                {step.label}
                <ArrowRight size={17} />
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}

function CancelDialog({
  record,
  close,
  cancel,
}: {
  record: Booking;
  close: () => void;
  cancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="staff-confirm"
      aria-labelledby="cancel-heading"
      onClose={close}
    >
      <h2 id="cancel-heading">Cancel reservation?</h2>
      <p>
        {record.name} · Table {record.tableId} · {displayTime(record.time)} CT
      </p>
      <p>
        The table will be available to book again.
        {record.items.length > 0 ? " This also cancels the kitchen order." : ""}
      </p>
      <div className="staff-change">
        <button className="staff-plain" onClick={close}>
          Keep reservation
        </button>
        <button className="staff-action" onClick={cancel}>
          Cancel reservation
        </button>
      </div>
    </dialog>
  );
}

function ServiceDay({
  date,
  change,
  busy,
}: {
  date: string;
  change: (date: string) => void;
  busy: boolean;
}) {
  return (
    <div className="staff-date">
      <button
        disabled={busy}
        aria-label="Previous day"
        onClick={() => change(addDays(date, -1))}
      >
        <ChevronLeft size={20} />
      </button>
      <input
        type="date"
        aria-label="Service date"
        disabled={busy}
        value={date}
        onChange={(e) => {
          if (e.target.value) change(e.target.value);
        }}
      />
      <button
        disabled={busy}
        aria-label="Next day"
        onClick={() => change(addDays(date, 1))}
      >
        <ChevronRight size={20} />
      </button>
      <button disabled={busy} onClick={() => change(texasTime().date)}>
        Today
      </button>
    </div>
  );
}

function Summary({ records }: { records: Booking[] }) {
  const active = records.filter((r) => r.status !== "cancelled");
  const orders = active.filter(
    (r) => r.items.length > 0 && r.orderStatus !== "cancelled",
  );
  const stats = [
    ["Booked parties", active.length],
    ["Guests", active.reduce((n, r) => n + r.guests, 0)],
    ["Kitchen orders", orders.length],
    ["Preorder total", money(orders.reduce((n, r) => n + r.totalCents, 0))],
  ];
  return (
    <dl className="staff-stats">
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [date, setDate] = useState("");
  const [records, setRecords] = useState<Booking[] | null>(null);
  const [updated, setUpdated] = useState("");
  const [fetching, setFetching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [cancelCode, setCancelCode] = useState("");
  const [kitchen, setKitchen] = useState(false);
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const sequence = useRef(0);

  const lock = useCallback((reason = "") => {
    sequence.current++;
    setSignedIn(false);
    setRecords(null);
    setError(reason);
    setUpdated("");
    setFetching(false);
    setCancelCode("");
    setNotice("");
    setQuery("");
    setFilter("");
    setKitchen(false);
  }, []);

  const load = useCallback(
    async (day: string) => {
      const request = ++sequence.current;
      setFetching(true);
      try {
        const data = await api<{ reservations: Booking[] }>(
          "/admin?date=" + encodeURIComponent(day),
        );
        if (request !== sequence.current) return;
        setRecords(
          data.reservations.toSorted(
            (a, b) =>
              a.time.localeCompare(b.time) ||
              a.tableId.localeCompare(b.tableId),
          ),
        );
        setSignedIn(true);
        setUpdated(
          new Date().toLocaleTimeString("en-US", {
            timeZone: "America/Chicago",
            hour: "numeric",
            minute: "2-digit",
            second: "2-digit",
          }),
        );
        setError("");
      } catch (e) {
        if (request !== sequence.current) return;
        if (statusCode(e) === 401) {
          lock();
          return;
        }
        setError(message(e));
      } finally {
        if (request === sequence.current) setFetching(false);
      }
    },
    [lock],
  );

  useEffect(() => {
    const day = texasTime().date;
    setDate(day);
    void load(day);
    return () => {
      sequence.current++;
    };
  }, [load]);
  useEffect(() => {
    if (!signedIn || busy || fetching) return;
    function refresh() {
      if (!document.hidden) void load(date);
    }
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [signedIn, busy, fetching, load, date]);

  async function signOut() {
    setBusy(true);
    sequence.current++;
    try {
      await api("/admin/logout", {});
      lock();
    } catch (e) {
      if (statusCode(e) === 401) lock();
      else setNotice("Sign out failed. Please try again.");
    } finally {
      setBusy(false);
      setFetching(false);
    }
  }
  function changeDate(day: string) {
    if (date !== day) {
      setRecords(null);
      setUpdated("");
      setDate(day);
    }
    setNotice("");
    setQuery("");
    setFilter("");
    setError("");
    void load(day);
  }
  async function save(record: Booking, change: Change) {
    if (busy) return;
    setCancelCode("");
    setBusy(true);
    setNotice("");
    sequence.current++;
    try {
      const updatedRecord = await api<Booking>("/admin/update", {
        code: record.code,
        ...change,
      });
      setRecords(
        (old) =>
          old?.map((r) => (r.code === record.code ? updatedRecord : r)) ?? null,
      );
    } catch (e) {
      if (statusCode(e) === 401) {
        lock("Sign in again to continue.");
        return;
      }
      setNotice(message(e));
    } finally {
      setBusy(false);
      setFetching(false);
    }
    void load(date);
  }

  if (signedIn === null)
    return (
      <div className="staff-page staff-wait">
        <Brand />
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button
              className="staff-action"
              disabled={fetching}
              onClick={() => load(date)}
            >
              Retry
            </button>
          </>
        ) : (
          <p role="status">Opening the service board…</p>
        )}
      </div>
    );
  if (!signedIn)
    return (
      <div className="staff-page">
        <StaffLogin
          notice={error}
          onLogin={() => {
            setSignedIn(true);
            changeDate(texasTime().date);
          }}
        />
      </div>
    );

  const search = query.trim().toLowerCase();
  const filterOptions = kitchen ? orderLabels : bookingLabels;
  const list = records?.filter((r) => !kitchen || r.items.length > 0) ?? [];
  const matches = list
    .filter((r) => !filter || filter === (kitchen ? r.orderStatus : r.status))
    .filter(
      (r) =>
        !search ||
        [
          r.code,
          r.tableId,
          r.name,
          r.phone,
          ...r.items.map((item) => item.name),
        ].some((v) => v.toLowerCase().includes(search)),
    );
  const confirm = records?.find(
    (r) => r.code === cancelCode && r.status === "confirmed",
  );
  const service = { records: matches, busy, save };
  function reset() {
    setQuery("");
    setFilter("");
  }
  return (
    <div className="staff-page">
      <div className="staff-bar">
        <div className="staff-wrap">
          <Brand />
          {updated && (
            <span className="staff-update">Updated {updated} CT</span>
          )}
          <button
            className="staff-plain"
            aria-label="Refresh"
            disabled={fetching || busy}
            onClick={() => {
              setNotice("");
              void load(date);
            }}
          >
            <RefreshCw size={17} className={fetching ? "staff-turn" : ""} />
            <span>Refresh</span>
          </button>
          <button className="staff-plain" disabled={busy} onClick={signOut}>
            <LogOut size={17} />
            Sign out
          </button>
        </div>
      </div>
      <div className="staff-wrap staff-board">
        <div className="staff-intro">
          <h1>Service board</h1>
          <ServiceDay date={date} change={changeDate} busy={busy} />
        </div>
        {records && <Summary records={records} />}
        {(error || notice) && (
          <p role="alert" className="staff-alert">
            {notice || error}{" "}
            {error && records ? "These results may be out of date." : ""}{" "}
            <button
              onClick={() => {
                setNotice("");
                void load(date);
              }}
              disabled={busy || fetching}
            >
              Refresh
            </button>
          </p>
        )}
        <div className="staff-tools">
          <div className="staff-switch" role="group" aria-label="View">
            <button
              aria-pressed={!kitchen}
              onClick={() => {
                reset();
                setKitchen(false);
              }}
            >
              <ClipboardList size={18} />
              Reservations
            </button>
            <button
              aria-pressed={kitchen}
              onClick={() => {
                reset();
                setKitchen(true);
              }}
            >
              <ChefHat size={18} />
              Kitchen orders
            </button>
          </div>
          <div className="staff-filter">
            <div className="staff-search">
              <Search size={16} />
              <input
                type="search"
                aria-label="Search"
                placeholder="Guest, table or code"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select
              aria-label="Status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {Object.entries(filterOptions).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div aria-busy={fetching}>
          {records === null ? (
            fetching && (
              <div className="staff-empty" role="status">
                Loading service details…
              </div>
            )
          ) : matches.length ? (
            kitchen ? (
              <Kitchen {...service} />
            ) : (
              <Reservations
                {...service}
                onCancel={(r) => setCancelCode(r.code)}
              />
            )
          ) : (
            <div className="staff-empty" role="status">
              {kitchen ? <ChefHat size={38} /> : <ClipboardList size={38} />}
              <h2>
                {list.length
                  ? "No matches"
                  : kitchen
                    ? "No kitchen orders"
                    : "No reservations"}
              </h2>
              {list.length ? (
                <button className="staff-plain" onClick={reset}>
                  <X size={16} />
                  Clear filters
                </button>
              ) : (
                <p>
                  {kitchen
                    ? "Preorders for this service day will appear here."
                    : "Bookings for this service day will appear here."}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
      {confirm && (
        <CancelDialog
          record={confirm}
          close={() => setCancelCode("")}
          cancel={() => save(confirm, { status: "cancelled" })}
        />
      )}
    </div>
  );
}
