import { gsap } from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";

const ease = gsap.parseEase("power2.inOut");
const out = gsap.parseEase("power2.out");
const clamp = gsap.utils.clamp(0, 1);
const pct = (n: number) => n.toFixed(3) + "%";

function reveal(el: HTMLElement, opacity: number) {
  el.style.opacity = String(opacity);
  el.style.visibility = opacity > 0 ? "visible" : "hidden";
}

// Compute every transform from one scroll position. No pixel offsets survive a resize.
function makeRenderer(root: HTMLElement) {
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const scene = find(".scene"),
    street = find(".street"),
    inside = find(".inside");
  const room = find(".room"),
    board = find(".menu-board"),
    meal = find(".meal"),
    poster = find(".poster");
  const entrance = find(".entrance");
  return (pos: number, mobile: boolean) => {
    const first = clamp(pos),
      second = clamp(pos - 1),
      entry = clamp(pos - 2);
    // Resize the actual source boxes so the compositor never enlarges a cached,
    // screen-sized bitmap. The detail crops share the street photo's coordinates.
    const zoom =
      1 + 0.52 * first + (mobile ? 1.18 : 1.58) * second + 1.55 * entry;
    const pan = (mobile ? 3.2 : 1.3) * first + (mobile ? 7.4 : 5.55) * second;
    street.style.setProperty("--zoom", String(zoom));
    street.style.setProperty("--pan", pct(pan));
    entrance.style.opacity = String(ease(clamp((pos - 1.05) / 0.74)));
    reveal(street, 1 - clamp((entry - 0.56) / 0.33));
    const opening = ease(clamp((entry - 0.02) / 0.88));
    inside.style.clipPath =
      "inset(" +
      pct(50 * (1 - opening)) +
      " " +
      pct(50 * (1 - Math.pow(opening, 1.55))) +
      ")";
    const menu = ease(clamp((pos - 3) / 0.95));
    room.style.transform = "scale(" + (1 + 0.3 * menu) + ")";
    if (mobile) {
      scene.style.width = "";
      scene.style.height = pct(38 + 62 * menu);
      poster.style.transform = "translateY(" + pct(menu * 101) + ")";
    } else {
      scene.style.height = "";
      scene.style.width = pct(50 + 50 * menu);
      poster.style.transform = "translateX(" + pct(menu * 101) + ")";
    }
    const focus = clamp((pos - 3.4) / 0.45);
    inside.style.filter = focus ? "brightness(" + (1 - focus * 0.64) + ")" : "";
    const sign = out(clamp((pos - 3.42) / 0.58)),
      exit = clamp((pos - 4) / 0.42);
    reveal(board, sign * (1 - exit));
    board.style.transform =
      "translateY(" +
      pct(-13 * (1 - sign)) +
      ") scale(" +
      (0.53 + 0.47 * sign + 0.12 * exit) +
      ")";
    const table = ease(clamp((pos - 4.18) / 0.82));
    reveal(meal, table);
    meal.style.transform = "translateY(" + pct(35 * (1 - table)) + ")";
  };
}

export function useWalk() {
  const stage = useRef<HTMLElement>(null);
  const [stop, setStop] = useState(0);
  const reduced = useRef(false);
  const go = useCallback((index: number, instant = false) => {
    const target = document.getElementById("stop-" + index);
    if (!target) return;
    window.scrollTo({
      top: target.offsetTop,
      behavior:
        reduced.current ||
        instant ||
        Math.abs(target.offsetTop - scrollY) > window.innerHeight * 1.5
          ? "instant"
          : "smooth",
    });
  }, []);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const render = makeRenderer(stage.current!);
    let height = 1;
    let frame = 0;
    let last = -1;
    let mobile = false;
    const draw = () => {
      frame = 0;
      const distance = gsap.utils.clamp(0, 5, window.scrollY / height);
      const nearest = Math.round(distance);
      render(reduced.current ? nearest : distance, mobile);
      if (last !== nearest) {
        last = nearest;
        setStop(nearest);
      }
    };
    const requestDraw = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const setup = () => {
      reduced.current = preference.matches;
      mobile =
        getComputedStyle(stage.current!).getPropertyValue("--split") !== "";
      const nextHeight = document.getElementById("stop-1")!.offsetTop;
      // Keep the current stop when rotating a phone or resizing a window.
      if (last >= 0 && nextHeight !== height) go(last, true);
      height = nextHeight;
      if (frame) cancelAnimationFrame(frame);
      draw();
    };
    const step = wheelGesture((direction) =>
      go(Math.max(0, Math.min(last + direction, 5))),
    );
    function wheel(event: WheelEvent) {
      if (
        document.querySelector("dialog[open]") ||
        (event.target instanceof Element &&
          canScrollBoard(event.target, event.deltaY))
      )
        return;
      step(event);
    }
    function canScrollBoard(target: Element, delta: number) {
      const board = target.closest(".sign");
      return (
        board &&
        (delta < 0
          ? board.scrollTop > 0
          : board.scrollTop + board.clientHeight < board.scrollHeight - 1)
      );
    }
    setup();
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("scroll", requestDraw, { passive: true });
    window.addEventListener("resize", setup);
    preference.addEventListener("change", setup);
    return () => {
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("scroll", requestDraw);
      window.removeEventListener("resize", setup);
      preference.removeEventListener("change", setup);
      cancelAnimationFrame(frame);
    };
  }, [go]);
  return { stage, stop, go };
}

// A wheel notch may be shorter than a snap point. Count small trackpad deltas
// in both directions and suppress the inertial tail of a completed gesture.
export function wheelGesture(advance: (direction: number) => void) {
  let lastTick = -Infinity,
    lastStep = -Infinity;
  let sum = 0,
    direction = 0,
    committed = 0;
  return (event: WheelEvent) => {
    if (
      event.ctrlKey ||
      event.metaKey ||
      !event.cancelable ||
      Math.abs(event.deltaX) >= Math.abs(event.deltaY)
    )
      return;
    event.preventDefault();
    const now = performance.now(),
      idle = now - lastTick;
    const sign = Math.sign(event.deltaY);
    if (idle > 150 || direction !== sign) sum = 0;
    lastTick = now;
    direction = sign;
    if (
      sign === committed &&
      (now - lastStep < 430 || (idle < 90 && now - lastStep < 850))
    )
      return;
    const unit =
      event.deltaMode === 1
        ? 16
        : event.deltaMode === 2
          ? window.innerHeight
          : 1;
    sum += event.deltaY * unit;
    if (Math.abs(sum) < 16) return;
    sum = 0;
    committed = sign;
    lastStep = now;
    advance(sign);
  };
}
