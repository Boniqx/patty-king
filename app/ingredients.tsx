import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Layers,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { burgers, dollars, sodas, type Burger } from "./menu";
import { wheelGesture } from "./walk";
import { sodaId } from "./booking";
import { Logo } from "./logo";

const pad = (n: number) => String(n).padStart(2, "0");

function CookingFilm({ index, name }: { index: number; name: string }) {
  const film = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const poster = "/images/grill-" + index + ".webp";
  useEffect(() => {
    const video = film.current!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      if (motion.matches) video.pause();
      else void video.play().catch(() => setPlaying(false));
    };
    update();
    motion.addEventListener("change", update);
    return () => {
      motion.removeEventListener("change", update);
      video.pause();
    };
  }, []);
  return (
    <div className="cooking-film">
      <video
        ref={film}
        src={"/films/sear-" + index + ".mp4"}
        poster={poster}
        aria-label={name}
        loop
        muted
        playsInline
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setUnavailable(true)}
      />
      {!unavailable && (
        <button
          className="film-toggle round"
          aria-label={playing ? "Pause cooking video" : "Play cooking video"}
          onClick={() => {
            const video = film.current!;
            if (video.paused) void video.play().catch(() => setPlaying(false));
            else video.pause();
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
      )}
    </div>
  );
}

type Jump = (step: number) => void;
function Artwork({
  item,
  index,
  step,
  go,
}: {
  item: Burger;
  index: number;
  step: number;
  go: Jump;
}) {
  const layer = step - 2;
  const focused = item.layers[layer];
  const mode = step === 1 ? "spread" : focused ? "focus" : "whole";
  return (
    <div className="story-art" data-mode={mode}>
      <div className="whole-shot" aria-hidden="true">
        <img draggable={false} src={"/images/" + item.id + ".webp"} alt="" />
        <span className="price">{dollars(item.price)}</span>
      </div>
      <div className="layer-sheet">
        {item.layers.map(({ label }, i) => {
          const from = item.cuts[i] / 1536,
            to = item.cuts[i + 1] / 1536;
          const middle = (from + to) / 2;
          const style = {
            "--center": middle * 100 + "%",
            "--center-shift": (0.5 - middle) * 100 + "%",
            "--fold": (2 - i) * 10 + "%",
            "--exit": i < layer ? "-115%" : "115%",
            "--lag": i * 75 + "ms",
            "--tilt": (i % 2 ? -1 : 1) * 3 + "deg",
          } as CSSProperties;
          return (
            <div key={label} className="sheet-row" style={style}>
              <div
                className={
                  "ingredient-piece" + (i === layer ? " featured" : "")
                }
              >
                <img
                  draggable={false}
                  src={"/images/" + item.id + "-layers.webp"}
                  alt=""
                  style={{
                    clipPath:
                      "inset(" + from * 100 + "% 0 " + (1 - to) * 100 + "% 0)",
                  }}
                />
              </div>
              <button
                className="callout"
                disabled={step !== 1}
                aria-hidden={step !== 1}
                onClick={() => go(i + 2)}
              >
                {label}
              </button>
            </div>
          );
        })}
      </div>
      {focused?.cooking && (
        <CookingFilm index={index} name={focused.title.replace("\n", " ")} />
      )}
    </div>
  );
}

// Read the snap interval from the rail, including fractional CSS pixels.
function stride(el: HTMLElement) {
  return el.querySelector(".story-track > div")!.getBoundingClientRect().height;
}

// All input methods target one local snap rail. Keep the document parked at
// the current diner scene, even when the device rotates or a video is playing.
function useStory(last: number) {
  const reel = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  const position = useRef(0);
  const go = useCallback(
    (target: number) => {
      const el = reel.current!;
      const n = Math.min(last, Math.max(0, target));
      const instant =
        matchMedia("(prefers-reduced-motion: reduce)").matches ||
        Math.abs(n - position.current) > 1;
      el.scrollTo({
        top: n * stride(el),
        behavior: instant ? "instant" : "smooth",
      });
    },
    [last],
  );
  useEffect(() => {
    const el = reel.current!,
      dialog = el.closest("dialog")!;
    const move = (direction: number) => go(position.current + direction);
    const gesture = wheelGesture(move);
    const wheel = (event: WheelEvent) => {
      const copy =
        event.target instanceof Element
          ? event.target.closest(".story-copy")
          : null;
      if (
        copy &&
        (event.deltaY < 0
          ? copy.scrollTop > 0
          : copy.scrollTop + copy.clientHeight < copy.scrollHeight - 1)
      )
        return;
      gesture(event);
    };
    // Treat a deliberate swipe as a single stop, even if the phone would
    // otherwise coast through multiple layers or bounce back after a short drag.
    let contact: Touch | null = null;
    const start = (event: TouchEvent) => {
      const copy =
        event.target instanceof Element
          ? event.target.closest(".story-copy")
          : null;
      contact =
        event.touches.length === 1 &&
        !(copy && copy.scrollHeight > copy.clientHeight + 1)
          ? event.touches[0]
          : null;
    };
    const end = (event: TouchEvent) => {
      if (!contact) return;
      const dx = contact.clientX - event.changedTouches[0].clientX;
      const dy = contact.clientY - event.changedTouches[0].clientY;
      contact = null;
      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) move(Math.sign(dy));
    };
    const key = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      const keys: Record<string, number> = {
        ArrowUp: -1,
        ArrowLeft: -1,
        PageUp: -1,
        ArrowDown: 1,
        ArrowRight: 1,
        PageDown: 1,
      };
      if (event.key === "Home" || event.key === "End")
        go(event.key === "Home" ? 0 : last);
      else if (keys[event.key]) move(keys[event.key]);
      else return;
      event.preventDefault();
    };
    let height = stride(el);
    const sync = () => {
      if (!el.clientHeight) return;
      if (stride(el) !== height) {
        height = stride(el);
        el.scrollTop = position.current * height;
        return;
      }
      const current = Math.max(
        0,
        Math.min(last, Math.round(el.scrollTop / height)),
      );
      if (current !== position.current) {
        el.querySelector(".story-copy")?.scrollTo({ top: 0 });
        position.current = current;
        setStep(current);
      }
    };
    const resize = new ResizeObserver(sync);
    resize.observe(el);
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchend", end, { passive: true });
    dialog.addEventListener("keydown", key);
    dialog.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("scroll", sync, { passive: true });
    return () => {
      resize.disconnect();
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchend", end);
      dialog.removeEventListener("wheel", wheel);
      dialog.removeEventListener("keydown", key);
      el.removeEventListener("scroll", sync);
    };
  }, [go, last]);
  return { reel, step, go };
}

type ItemActions = { home: () => void; reserve: (id: string) => void };
function Ingredients({
  item,
  index,
  next,
  home,
  reserve,
}: ItemActions & {
  item: Burger;
  index: number;
  next: () => void;
}) {
  const name = item.title.join(" ");
  const stops = [
    name,
    "All five layers",
    ...item.layers.map((l) => l.label),
    "Reassembled",
  ];
  const last = stops.length - 1;
  const { reel, step, go } = useStory(last);
  const layer = item.layers[step - 2];
  const title =
    step === 0
      ? item.title.join("\n")
      : step === 1
        ? "Layer by\nlayer"
        : (layer?.title ?? "All back\ntogether");
  const copy =
    step === 0
      ? item.introduction
      : step === 1
        ? "Scroll from the toasted crown to the bottom bun, or tap a label to jump to your favorite layer."
        : (layer?.copy ?? item.finish);
  const action =
    step === 0
      ? "Explore layers"
      : step === 1
        ? "Start with the bun"
        : step === last - 1
          ? "Reassemble"
          : step === last
            ? index === burgers.length - 1
              ? "See drinks"
              : "Next burger"
            : "Next layer";
  const style = {
    "--accent": item.ink,
    "--surface": item.color,
    "--backdrop": item.backdrop,
  } as CSSProperties;
  return (
    <div
      className="burger-story"
      ref={reel}
      style={style}
      data-step={step}
      data-cooking={!!layer?.cooking}
    >
      <div className="story-frame">
        <button
          className="story-logo"
          type="button"
          aria-label="Patty King home"
          onClick={home}
        >
          <Logo />
        </button>
        <span id="popup-title" className="sr">
          {name}
        </span>
        <div className="item-links">
          {step > 1 && (
            <button
              className="all-layers"
              aria-label="All layers"
              onClick={() => go(1)}
            >
              <Layers size={18} aria-hidden="true" /> <span>All layers</span>
            </button>
          )}
          <button className="next-item" aria-label="Next item" onClick={next}>
            <span>Next item</span> <ArrowRight size={18} />
          </button>
        </div>
        <Artwork index={index} item={item} step={step} go={go} />
        <div className="story-text">
          <div className="story-copy" aria-live="polite" aria-atomic="true">
            <div key={step}>
              <div className="kicker">
                <span aria-hidden="true">★</span>
                {step === 0 ? "Burger No. " + pad(index + 1) : name}
                {layer && (
                  <>
                    <i /> Layer {step - 1}
                  </>
                )}
              </div>
              <h2
                data-wide={title.split("\n").some((word) => word.length >= 12)}
              >
                {title}
              </h2>
              <p>{copy}</p>
            </div>
          </div>
          <div className="story-footer">
            <div className="story-controls">
              {step > 0 && (
                <button
                  className="round previous"
                  aria-label="Previous step"
                  onClick={() => go(step - 1)}
                >
                  <ArrowUp />
                </button>
              )}
              <button
                className="pill story-advance"
                onClick={() => (step === last ? next() : go(step + 1))}
              >
                {step === 1 ? (
                  <>
                    <span className="bun-long">{action}</span>
                    <span className="bun-short">First layer</span>
                  </>
                ) : (
                  action
                )}
                {step === last ? (
                  <ArrowRight size={19} />
                ) : step === last - 1 ? (
                  <RotateCcw size={18} />
                ) : (
                  <ArrowDown size={19} />
                )}
              </button>
              <button
                className="pill item-book story-reserve"
                type="button"
                onClick={() => reserve(item.id)}
                aria-haspopup="dialog"
              >
                <CalendarDays size={18} aria-hidden="true" />
                Reserve a table
              </button>
            </div>
            <div
              className="timeline"
              role="group"
              aria-label="Burger story progress"
            >
              <span>{pad(step + 1)}</span>
              {stops.map((label, i) => (
                <button
                  key={label}
                  title={label}
                  aria-label={"Go to " + label}
                  aria-current={i === step ? "step" : undefined}
                  data-past={i < step}
                  onClick={() => go(i)}
                />
              ))}
              <span>{pad(stops.length)}</span>
            </div>
          </div>
        </div>
        <div className="checks" />
      </div>
      <div className="story-track" aria-hidden="true">
        {stops.map((s) => (
          <div key={s} />
        ))}
      </div>
    </div>
  );
}

export function Dish({
  index,
  change,
  home,
  reserve,
}: ItemActions & {
  index: number;
  change: (i: number) => void;
}) {
  const [drink, setDrink] = useState(0);
  const item = burgers[index];
  if (item)
    return (
      <Ingredients
        home={home}
        reserve={reserve}
        index={index}
        item={item}
        next={() => change(index + 1)}
      />
    );
  return (
    <div className="dish drinks">
      <div className="dish-photo">
        <button
          className="drink-logo"
          type="button"
          aria-label="Patty King home"
          onClick={home}
        >
          <Logo />
        </button>
        <img
          className="glass"
          alt="Iced cola in a diner glass"
          src="/images/booth.webp"
        />
      </div>
      <div className="notes">
        <div className="dish-title">
          <h2 id="popup-title">Fountain soda</h2>
          <b>$3.00</b>
        </div>
        <h3>Choose your flavor</h3>
        <div className="flavors">
          {sodas.map(([name], i) => (
            <button
              key={name}
              aria-pressed={i === drink}
              onClick={() => setDrink(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <p aria-live="polite">{sodas[drink][1]}</p>
        <div className="drink-actions">
          <button
            className="pill"
            aria-haspopup="dialog"
            onClick={() => reserve(sodaId(drink))}
          >
            <CalendarDays size={18} aria-hidden="true" />
            Reserve a table
          </button>
          <button className="next-drink" onClick={() => change(0)}>
            Next item <ArrowRight size={19} />
          </button>
        </div>
      </div>
    </div>
  );
}
