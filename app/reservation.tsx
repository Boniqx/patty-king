import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Clock3,
  CupSoda,
  Minus,
  Plus,
} from "lucide-react";
import {
  addDays,
  api,
  catalog,
  displayTime,
  hours,
  money,
  tables,
  texasTime,
  type ReservationRecord,
} from "./booking";

type Cart = Record<string, number>;
type Step = 0 | 1 | 2 | 3;
const heading = [
  "Reserve a table",
  "Your details",
  "Review your visit",
  "Table reserved",
];
const buttonText = ["Continue", "Review visit", "Confirm reservation", "Done"];
const firstTime = (date: string, now: ReturnType<typeof texasTime>) =>
  hours.find(
    (time) => date > now.date || (date === now.date && time > now.time),
  ) ?? "";

function FloorPlan({
  guests,
  busy,
  selected,
  choose,
}: {
  guests: number;
  busy?: string[];
  selected: string;
  choose: (id: string) => void;
}) {
  return (
    <div className="pk-floor" role="group" aria-label="Choose your table">
      <div className="pk-counter" aria-hidden="true">
        Kitchen
      </div>
      <div className="pk-map">
        <div className="pk-zones" aria-hidden="true">
          <span>Windows</span>
          <span>Center</span>
          <span>Wall</span>
        </div>
        <div className="pk-tables">
          {tables.map(({ id, zone, seats }) => {
            const booked = busy?.includes(id);
            const tooSmall = seats < guests;
            const active = id === selected;
            return (
              <button
                key={id}
                type="button"
                className={zone === "Center table" ? "pk-table" : "pk-booth"}
                data-table={id}
                disabled={!busy || booked || tooSmall}
                aria-label={[
                  "Table " + id,
                  zone,
                  seats + " seats",
                  booked ? "booked" : tooSmall ? "too small" : "",
                ]
                  .filter(Boolean)
                  .join(", ")}
                aria-pressed={active}
                onClick={() => choose(id)}
              >
                <span className="pk-top">
                  <strong>
                    {active && <Check size={14} strokeWidth={3} />}
                    {id}
                  </strong>
                  <small>{booked ? "Booked" : seats + " seats"}</small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="pk-door" aria-hidden="true">
        <ArrowUp size={15} /> Entrance
      </div>
    </div>
  );
}

function Preorder({
  cart,
  change,
  total,
}: {
  cart: Cart;
  change: (cart: Cart) => void;
  total: number;
}) {
  const units = Object.values(cart).reduce((sum, qty) => sum + qty, 0);
  return (
    <div>
      <div className="pk-row">
        <h3>
          Preorder <span>Optional</span>
        </h3>
        {units > 0 && (
          <button type="button" className="pk-link" onClick={() => change({})}>
            Clear order
          </button>
        )}
      </div>
      <ul className="pk-menu">
        {catalog.map(({ id, name, price, image }) => {
          const qty = cart[id] ?? 0;
          return (
            <li key={id}>
              {image ? (
                <img src={image} alt="" />
              ) : (
                <CupSoda size={26} aria-hidden="true" />
              )}
              <span>
                {name}
                <small>{money(Math.round(price * 100))}</small>
              </span>
              <div className="pk-stepper">
                <button
                  type="button"
                  aria-label={"Remove " + name}
                  disabled={!qty}
                  onClick={() => change({ ...cart, [id]: qty - 1 })}
                >
                  <Minus size={17} />
                </button>
                <span aria-live="polite">{qty}</span>
                <button
                  type="button"
                  aria-label={"Add " + name}
                  disabled={qty >= 12 || units >= 32}
                  onClick={() => change({ ...cart, [id]: qty + 1 })}
                >
                  <Plus size={17} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="pk-row pk-subtotal" aria-live="polite">
        <span>Preorder subtotal</span>
        <b>{money(total)}</b>
      </div>
      {units >= 32 && <p role="status">Limit of 32 items per reservation.</p>}
    </div>
  );
}

function Receipt({
  items,
  total,
}: {
  items: ReservationRecord["items"];
  total: number;
}) {
  return (
    <div className="pk-ticket">
      <h3>{items.length ? "Your preorder" : "Table only"}</h3>
      {items.length ? (
        <>
          <ul>
            {items.map((item) => (
              <li key={item.id} className="pk-row">
                <span>
                  {item.quantity} × {item.name}
                </span>
                <b>{money(item.unitCents * item.quantity)}</b>
              </li>
            ))}
          </ul>
          <div className="pk-row pk-subtotal">
            <b>Subtotal</b>
            <b>{money(total)}</b>
          </div>
          <p>Pay at the restaurant.</p>
        </>
      ) : (
        <p>Order at the restaurant when you arrive.</p>
      )}
    </div>
  );
}

export function Reservation({
  done,
  initialItem,
}: {
  done: () => void;
  initialItem?: string;
}) {
  const [now, setNow] = useState(texasTime);
  const [date, setDate] = useState(() =>
    firstTime(now.date, now) ? now.date : addDays(now.date, 1),
  );
  const [time, setTime] = useState(() => firstTime(date, now));
  const [guests, setGuests] = useState(2);
  const [tableId, setTableId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [cart, setCart] = useState<Cart>(() =>
    initialItem ? { [initialItem]: 1 } : {},
  );
  const [step, setStep] = useState<Step>(0);
  const [availability, setAvailability] = useState<{
    path: string;
    busy?: string[];
    failed?: boolean;
  }>();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [record, setRecord] = useState<ReservationRecord>();
  const request = useRef<{ data: string; id: string } | null>(null);
  const content = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);

  const maxDate = addDays(now.date, 60);
  const validDate = date >= now.date && date <= maxDate;
  const times = validDate
    ? hours.filter((t) => date > now.date || t > now.time)
    : [];
  const path = times.includes(time)
    ? "/availability?date=" + date + "&time=" + encodeURIComponent(time)
    : "";
  const current = availability?.path === path ? availability : undefined;
  const available =
    current?.busy &&
    tables.filter((t) => t.seats >= guests && !current.busy!.includes(t.id));
  const selected = available?.find((t) => t.id === tableId);
  const items = catalog
    .filter((item) => cart[item.id] > 0)
    .map(({ id, name, price }) => ({
      id,
      name,
      unitCents: Math.round(price * 100),
      quantity: cart[id],
    }));
  const total = items.reduce(
    (sum, item) => sum + item.unitCents * item.quantity,
    0,
  );

  useEffect(() => {
    content.current?.scrollTo({ top: 0 });
    title.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => {
    if (step !== 0 || !path) return;
    let active = true;
    setAvailability(undefined);
    const refresh = () =>
      api<{ busy: string[] }>(path)
        .then(({ busy }) => {
          if (active) {
            setAvailability({ path, busy });
            setTableId((id) => (busy.includes(id) ? "" : id));
          }
        })
        .catch(() => {
          if (active) setAvailability({ path, failed: true });
        });
    void refresh();
    const interval = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30000);
    return () => {
      window.clearInterval(interval);
      active = false;
    };
  }, [step, path, attempt]);

  function resetTable() {
    setError("");
    setTableId("");
  }
  function back() {
    setError("");
    setStep(step === 2 ? 1 : 0);
  }
  async function advance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    if (step === 3) {
      done();
      return;
    }
    setError("");
    if (step === 0 && !selected) return;
    const clock = texasTime();
    if (date < clock.date || (date === clock.date && time <= clock.time)) {
      setNow(clock);
      setTime("");
      setTableId("");
      setStep(0);
      setError("That time has passed. Please choose a new seating.");
      return;
    }
    if (step < 2) {
      setStep(step === 0 ? 1 : 2);
      return;
    }
    const payload = {
      tableId,
      date,
      time,
      guests,
      name: name.trim(),
      phone: phone.trim(),
      items: items.map(({ id, quantity }) => ({ id, quantity })),
    };
    // A retry after an interrupted response must return the original booking.
    const data = JSON.stringify(payload);
    if (request.current?.data !== data)
      request.current = { data, id: crypto.randomUUID() };
    setSaving(true);
    try {
      const confirmed = await api<ReservationRecord>("/reservations", {
        ...payload,
        requestId: request.current.id,
      });
      setRecord(confirmed);
      setStep(3);
    } catch (e) {
      if (e instanceof Error && "status" in e && e.status === 409) {
        setTableId("");
        setStep(0);
        setError(
          "Someone just booked that table. Please choose another table or time.",
        );
      } else {
        setError(
          e instanceof Error
            ? e.message
            : "We couldn’t confirm your reservation. Please try again.",
        );
      }
    } finally {
      setSaving(false);
    }
  }

  const seat = tables.find((t) => t.id === (record?.tableId ?? tableId));
  const when = record?.date ?? date;
  const visit = step > 0 && (
    <div className="pk-visit">
      <h3>
        {seat?.zone} {seat?.id}
      </h3>
      <p>
        {record?.guests ?? guests}{" "}
        {(record?.guests ?? guests) === 1 ? "guest" : "guests"} · 90 minutes
      </p>
      <p>
        {new Date(when + "T12:00").toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        })}{" "}
        · {displayTime(record?.time ?? time)} CT
      </p>
    </div>
  );
  return (
    <form className="pk-book" onSubmit={advance}>
      <div className="pk-title">
        <span>{record ? "Confirmed" : "Step " + (step + 1) + " of 3"}</span>
        <h2 id="reservation-title" tabIndex={-1} ref={title}>
          {heading[step]}
        </h2>
      </div>
      <div className="pk-content" ref={content}>
        {step === 0 ? (
          <div className="pk-grid">
            <div>
              <div className="pk-fields">
                <label>
                  Guests
                  <select
                    value={guests}
                    onChange={(e) => {
                      resetTable();
                      setGuests(Number(e.target.value));
                    }}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Date
                  <input
                    type="date"
                    value={date}
                    min={now.date}
                    max={maxDate}
                    required
                    onChange={(e) => {
                      const d = e.target.value;
                      resetTable();
                      setDate(d);
                      setTime(
                        time && (d > now.date || time > now.time)
                          ? time
                          : firstTime(d, now),
                      );
                    }}
                  />
                </label>
                <label>
                  Time (Central)
                  <select
                    value={time}
                    disabled={!times.length}
                    required
                    onChange={(e) => {
                      resetTable();
                      setTime(e.target.value);
                    }}
                  >
                    {!time && <option value="">Select time</option>}
                    {times.map((t) => (
                      <option key={t} value={t}>
                        {displayTime(t)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="pk-duration">
                <Clock3 size={16} aria-hidden="true" />
                90 minutes per seating
              </p>
            </div>
            <div className="pk-dining">
              <h3>Choose your table</h3>
              <FloorPlan
                guests={guests}
                busy={current?.busy}
                selected={selected?.id ?? ""}
                choose={(id) => {
                  setError("");
                  setTableId(id);
                }}
              />
              <div className="pk-legend">
                <span>Available</span>
                <span>Selected</span>
                <span>Unavailable</span>
              </div>
            </div>
          </div>
        ) : step === 1 ? (
          <div className="pk-grid">
            <div>
              {visit}
              <div className="pk-contact">
                <label>
                  Name
                  <input
                    autoComplete="name"
                    required
                    maxLength={60}
                    pattern=".*\S.*"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                  />
                </label>
                <label>
                  Phone number
                  <input
                    type="tel"
                    autoComplete="tel"
                    required
                    maxLength={32}
                    value={phone}
                    onChange={(e) => {
                      const value = e.target.value;
                      setPhone(value);
                      const digits = value.replace(/\D/g, "").length;
                      e.target.setCustomValidity(
                        digits >= 7 &&
                          digits <= 15 &&
                          /^\+?[\d() .-]+$/.test(value.trim())
                          ? ""
                          : "Enter a phone number with 7 to 15 digits.",
                      );
                    }}
                    placeholder="(512) 555-0100"
                  />
                </label>
              </div>
              <p className="pk-note">Preorders are paid at the restaurant.</p>
            </div>
            <Preorder cart={cart} change={setCart} total={total} />
          </div>
        ) : (
          <div className="pk-grid">
            <div>
              {visit}
              {record ? (
                <div className="pk-code" role="status">
                  Reservation code <b>{record.code}</b>
                  <p>Show this code when you arrive.</p>
                </div>
              ) : (
                <div className="pk-guest">
                  <b>{name.trim()}</b>
                  <p>{phone.trim()}</p>
                </div>
              )}
            </div>
            <Receipt
              items={record?.items ?? items}
              total={record?.totalCents ?? total}
            />
          </div>
        )}
      </div>
      <div className="pk-footer">
        {error && (
          <div className="pk-error" role="alert">
            {error}
          </div>
        )}
        <div className="pk-row">
          {step === 0 ? (
            <div className="pk-selection" role="status">
              {!validDate ? (
                "Choose a date in the next 60 days."
              ) : !times.length ? (
                "No times left today. Try another date."
              ) : !time ? (
                "Choose a time."
              ) : current?.failed ? (
                <>
                  Couldn’t check tables.{" "}
                  <button
                    className="pk-link"
                    type="button"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    Try again
                  </button>
                </>
              ) : !available ? (
                "Checking tables…"
              ) : selected ? (
                selected.zone + " " + selected.id
              ) : available.length ? (
                available.length +
                " " +
                (available.length === 1 ? "table" : "tables") +
                " available"
              ) : (
                "No tables fit. Try another time."
              )}
            </div>
          ) : step < 3 ? (
            <button
              className="pk-back"
              type="button"
              disabled={saving}
              onClick={back}
            >
              <ArrowLeft size={17} /> Back
            </button>
          ) : null}
          <button
            className="pill"
            type="submit"
            disabled={saving || (step === 0 && !selected)}
          >
            {saving ? "Reserving…" : buttonText[step]}{" "}
            {step >= 2 ? <Check size={18} /> : <ArrowRight size={18} />}
          </button>
        </div>
      </div>
    </form>
  );
}
