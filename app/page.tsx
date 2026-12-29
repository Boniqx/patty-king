"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Plus,
  X,
  Menu,
  CupSoda,
} from "lucide-react";
import { Dish } from "./ingredients";
import { burgers, dollars } from "./menu";
import { useWalk } from "./walk";
import { Reservation } from "./reservation";

import { Logo } from "./logo";

function Spark() {
  return (
    <svg viewBox="0 0 48 50" className="spark" aria-hidden="true">
      <path d="M43 38Q14 38 4 46L4 37Q25 31 43 38M44 31Q15 12 4 14L7 6Q29 13 44 31M46 24Q37 5 27 1L36 0Q45 9 46 24" />
    </svg>
  );
}

function Street() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="street">
        <img fetchPriority="high" src="/images/approach.webp" alt="" />
        <img className="closeup facade" src="/images/facade.webp" alt="" />
        <img className="closeup entrance" src="/images/entrance.webp" alt="" />
      </div>
      <div className="inside">
        <div className="room">
          <img fetchPriority="low" src="/images/interior.webp" alt="" />
          <div className="letterboard">
            <strong>Patty King</strong>
            {burgers.map((b) => (
              <span key={b.id}>
                {b.title.join(" ")} <em>{dollars(b.price)}</em>
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Poster({
  index,
  go,
  open,
}: {
  index: number;
  go: (i: number) => void;
  open: (i: number) => void;
}) {
  const swipe = useRef<{ x: number; y: number } | null>(null);
  return (
    <div
      className="poster"
      onTouchStart={(event) => {
        const contact = event.touches[0];
        swipe.current =
          event.touches.length === 1
            ? { x: contact.clientX, y: contact.clientY }
            : null;
      }}
      onTouchCancel={() => {
        swipe.current = null;
      }}
      onTouchEnd={(event) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start) return;
        const dx = start.x - event.changedTouches[0].clientX;
        const dy = start.y - event.changedTouches[0].clientY;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          go((index + Math.sign(dx) + burgers.length) % burgers.length);
        }
      }}
    >
      {burgers.map((item, i) => (
        <article
          key={item.id}
          aria-hidden={i !== index}
          data-position={
            i < index ? "before" : i === index ? "current" : "after"
          }
          className={"feature burger-" + i}
        >
          <h2>
            <span>
              <Spark />
              {item.title[0]}
              <Spark />
            </span>
            {item.title[1]}
          </h2>
          <button
            type="button"
            aria-label={"Explore " + item.title.join(" ")}
            className="food"
            aria-haspopup="dialog"
            disabled={i !== index}
            onClick={() => open(i)}
          >
            <img
              draggable="false"
              src={"/images/" + item.id + ".webp"}
              alt={item.title.join(" ")}
              fetchPriority={i === 0 ? "high" : "low"}
            />
            <span className="price">{dollars(item.price)}</span>
            <span className="explore" aria-hidden="true">
              <Plus size={20} />
              <span>See layers</span>
            </span>
          </button>
          <p>{item.description}</p>
        </article>
      ))}
      <div className="controls">
        <button
          aria-label="Previous burger"
          className="round"
          onClick={() => go((index + 3) % 4)}
        >
          <ArrowLeft />
        </button>
        <span className="count">0{index + 1}</span>
        <div className="progress">
          {burgers.map((b, i) => (
            <button
              key={b.id}
              onClick={() => go(i)}
              aria-label={"Show " + b.title.join(" ")}
              aria-current={index === i}
            />
          ))}
        </div>
        <span className="count muted">04</span>
        <button
          aria-label="Next burger"
          className="round"
          onClick={() => go((index + 1) % 4)}
        >
          <ArrowRight />
        </button>
      </div>
      <div className="checks" />
    </div>
  );
}

function Board({
  open,
  next,
}: {
  open: (i: number) => void;
  next: () => void;
}) {
  return (
    <section className="menu-board" aria-label="Menu">
      <div className="sign">
        <h2 tabIndex={-1} id="menu-title">
          On the menu
        </h2>
        {burgers.map((b, i) => (
          <button aria-haspopup="dialog" key={b.id} onClick={() => open(i)}>
            <img alt="" src={"/images/" + b.id + ".webp"} />
            <span>{b.title.join(" ")}</span>
            <i />
            <b>{dollars(b.price)}</b>
            <Plus />
          </button>
        ))}
        <button aria-haspopup="dialog" onClick={() => open(4)}>
          <span className="soda">
            <CupSoda />
          </span>
          <span>Fountain soda</span>
          <i />
          <b>$3.00</b>
          <Plus />
        </button>
      </div>
      <button className="pill" onClick={next}>
        Take a seat <ArrowDown size={18} />
      </button>
    </section>
  );
}

export default function Home() {
  const { stage, stop, go } = useWalk();
  const [popup, setPopup] = useState<number | null>(null);
  const [booking, setBooking] = useState<{ initialItem?: string } | null>(null);
  const bookingModal = useRef<HTMLDialogElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const reserve = (initialItem?: string) => setBooking({ initialItem });
  useEffect(() => {
    if (!booking) return;
    const dialog = bookingModal.current!;
    if (!dialog.open) dialog.showModal();
    const video = modal.current?.querySelector("video");
    const resume = video && !video.paused;
    video?.pause();
    return () => {
      if (resume && video.isConnected) void video.play().catch(() => {});
    };
  }, [booking]);
  const previousStop = useRef(0);
  const burger = Math.min(stop, 3);
  const item = burgers[burger];
  const menu = stop === 4;
  const meal = stop === 5;
  const active = stop < 4;
  const labels = [
    "Scroll to walk in",
    "Step closer",
    "Come on in",
    "See the menu",
  ];
  useEffect(() => {
    if (previousStop.current === stop) return;
    const from = previousStop.current;
    previousStop.current = stop;
    const focus = document.activeElement;
    if (focus?.matches(":focus-visible") || focus === document.body) {
      const destination = menu
        ? "#menu-title"
        : meal
          ? "#meal-title"
          : from >= 4
            ? ".brand"
            : null;
      if (destination)
        document
          .querySelector<HTMLElement>(destination)
          ?.focus({ preventScroll: true });
    }
  }, [stop, menu, meal]);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        popup !== null ||
        booking !== null ||
        event.defaultPrevented ||
        event.metaKey ||
        event.altKey ||
        event.ctrlKey
      )
        return;
      const dir = ["ArrowDown", "PageDown", "ArrowRight"].includes(event.key)
        ? 1
        : ["ArrowUp", "PageUp", "ArrowLeft"].includes(event.key)
          ? -1
          : 0;
      if (event.key === "Home" || event.key === "End") {
        event.preventDefault();
        go(event.key === "Home" ? 0 : 5, true);
        return;
      }
      if (dir) {
        event.preventDefault();
        go(Math.min(5, Math.max(0, stop + dir)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [popup, booking, stop, go]);

  useEffect(() => {
    if (popup !== null) {
      const dialog = modal.current!;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      // Firefox can restore a previous story’s position when reopening a dialog.
      dialog
        .querySelector(".burger-story")
        ?.scrollTo({ top: 0, behavior: "instant" });
      dialog.querySelector("button")?.focus({ preventScroll: true });
    }
  }, [popup]);

  return (
    <>
      <div aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div id={"stop-" + i} className="snap" key={i} />
        ))}
      </div>
      <main
        ref={stage}
        className={active ? "walk step-" + stop : menu ? "at-menu" : "at-meal"}
        style={{ "--paper": item.color, "--ink": item.ink } as CSSProperties}
      >
        <h1 className="sr">Patty King burger joint</h1>
        <div className="sr" aria-live="polite">
          {active ? item.title.join(" ") : menu ? "Menu" : "Enjoy your meal"}
        </div>
        <header>
          <button
            aria-label="Patty King home"
            className="brand"
            onClick={() => go(0, true)}
          >
            <Logo />
          </button>
          <nav>
            <button className="menu-link" onClick={() => go(menu ? 0 : 4)}>
              {menu ? <ArrowLeft size={19} /> : <Menu size={20} />}
              {menu ? "Back outside" : "Menu"}
            </button>
            <button
              aria-haspopup="dialog"
              className="pill"
              onClick={() => reserve()}
            >
              Reserve a table <ArrowUpRight size={18} />
            </button>
          </nav>
        </header>
        <Street />
        <div inert={!active}>
          <Poster index={burger} open={setPopup} go={go} />
        </div>
        <div inert={!menu}>
          <Board open={setPopup} next={() => go(5)} />
        </div>
        <section className="meal" inert={!meal}>
          <img
            fetchPriority="low"
            src="/images/booth.webp"
            alt="Burger and fries served with an iced cola at a window booth"
          />
          <div className="farewell">
            <h2 tabIndex={-1} id="meal-title">
              Enjoy
              <br />
              your meal!
            </h2>
            <p>There’s a booth waiting for you.</p>
            <button
              aria-haspopup="dialog"
              className="pill"
              onClick={() => reserve()}
            >
              Reserve a table <ArrowUpRight size={19} />
            </button>
            <button className="restart" onClick={() => go(0)}>
              Back outside <ArrowUp size={16} />
            </button>
            <a
              className="credit"
              href="/credits.txt"
              target="_blank"
              rel="noopener"
            >
              Image credits
            </a>
            <div className="checks" />
          </div>
        </section>
        {active && (
          <button className="walk-in" onClick={() => go(stop + 1)}>
            <span>
              <ArrowDown size={21} />
            </span>
            {labels[stop]}
          </button>
        )}
      </main>
      <dialog
        ref={modal}
        className={
          popup !== null && popup < burgers.length ? "story-dialog" : undefined
        }
        aria-labelledby="popup-title"
        onClose={() => setPopup(null)}
        onClick={(e) => {
          if (e.target === modal.current) modal.current.close();
        }}
      >
        <button
          className="round close"
          aria-label="Close"
          onClick={() => modal.current?.close()}
        >
          <X />
        </button>
        {popup !== null && (
          <Dish
            key={popup}
            index={popup}
            change={setPopup}
            reserve={reserve}
            home={() => {
              modal.current?.close();
              go(0, true);
            }}
          />
        )}
      </dialog>
      <dialog
        className="reservation-dialog"
        aria-labelledby="reservation-title"
        ref={bookingModal}
        onClose={() => setBooking(null)}
      >
        <button
          type="button"
          className="round close"
          aria-label="Close reservation"
          onClick={() => bookingModal.current?.close()}
        >
          <X />
        </button>
        {booking && (
          <Reservation
            initialItem={booking.initialItem}
            done={() => bookingModal.current?.close()}
          />
        )}
      </dialog>
    </>
  );
}
