import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isTipKey, tipByName, tipContext, tipFor, tipsEnabled, TIPS_HIDE_EVENT, useTipsEnabled, type ResolvedTip } from "./tips";

const DELAY = 450;
const GAP = 8;
const CONTROL = 'button, a[href], select, input, textarea, [role="button"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="checkbox"]';

function ownName(el: Element) {
  const aria = el.getAttribute("aria-label");
  if (aria) return aria;
  if (el.matches("select, input, textarea")) return "";
  const t = (el.textContent ?? "").replace(/\s+/g, " ").trim();
  return t.length <= 48 ? t : "";
}

/** Walks up from the hovered node to the nearest element the map has a tip for. */
function resolve(start: Element | null): { anchor: Element; tip: ResolvedTip } | null {
  const ctx = tipContext();
  let fallback: { anchor: Element; tip: ResolvedTip } | null = null;
  for (let el = start; el && el !== document.body; el = el.parentElement) {
    const key = el.getAttribute("data-tip");
    if (key !== null) {
      if (!isTipKey(key)) return null;
      return { anchor: el, tip: tipFor(key, { ...ctx, label: ownName(start?.closest(CONTROL) ?? el), arg: el.getAttribute("data-tip-arg") ?? "" }) };
    }
    const setting = el.getAttribute("data-setting");
    if (setting) {
      const tip = tipByName(setting, ctx);
      if (tip) return { anchor: fallback?.anchor ?? el, tip };
    }
    if (el.matches(CONTROL)) {
      const label = ownName(el);
      const tip = tipByName(label, ctx);
      if (tip) return { anchor: el, tip };
      // A button with only an icon, or one that carried a native title: show that.
      const title = el.getAttribute("title") ?? el.getAttribute("data-title");
      const aria = el.getAttribute("aria-label");
      if (!fallback && (title || (aria && !(el.textContent ?? "").trim()))) {
        const name = aria || label || title || "";
        fallback = { anchor: el, tip: { key: "", name, text: title && title !== name ? title : undefined } };
      }
    }
  }
  return fallback;
}

/** The one tooltip layer of the studio. Mounted once by StudioShell. */
export function StudioTips() {
  const enabled = useTipsEnabled();
  const [shown, setShown] = useState<{ anchor: Element; tip: ResolvedTip } | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) { setShown(null); return; }
    let timer: number | undefined;
    let current: Element | null = null;
    // Focus shows a tip only when the keyboard moved it, so clicking into a text field stays quiet.
    let byKeyboard = false;
    const hide = () => { window.clearTimeout(timer); setShown(null); };
    const leave = () => { current = null; hide(); };
    const aim = (target: EventTarget | null, wait: number) => {
      if (!tipsEnabled() || tipContext().playing) return;
      const hit = target instanceof Element ? resolve(target) : null;
      if (!hit) { leave(); return; }
      if (hit.anchor === current) return;
      current = hit.anchor;
      hide();
      // The dark tooltip replaces the browser's own.
      const titled = hit.anchor.closest("[title]");
      if (titled) { titled.setAttribute("data-title", titled.getAttribute("title") ?? ""); titled.removeAttribute("title"); }
      timer = window.setTimeout(() => { if (hit.anchor.isConnected) setShown(hit); }, wait);
    };
    const over = (e: MouseEvent) => aim(e.target, DELAY);
    const focus = (e: FocusEvent) => { if (byKeyboard && e.target instanceof Element && e.target.matches(":focus-visible")) aim(e.target, DELAY); };
    const out = (e: MouseEvent) => { if (!e.relatedTarget) leave(); };
    const key = (e: KeyboardEvent) => { if (e.key === "Tab") byKeyboard = true; else hide(); };
    const pointer = () => { byKeyboard = false; hide(); };
    document.addEventListener("mouseover", over);
    document.addEventListener("mouseout", out);
    document.addEventListener("focusin", focus);
    document.addEventListener("focusout", leave);
    // Hidden on click, scroll and playback; it comes back only after the pointer leaves and returns.
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("click", hide, true);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("wheel", hide, { capture: true, passive: true });
    document.addEventListener("keydown", key, true);
    window.addEventListener("blur", leave);
    window.addEventListener(TIPS_HIDE_EVENT, hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("mouseover", over);
      document.removeEventListener("mouseout", out);
      document.removeEventListener("focusin", focus);
      document.removeEventListener("focusout", leave);
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("click", hide, true);
      document.removeEventListener("scroll", hide, true);
      document.removeEventListener("wheel", hide, true);
      document.removeEventListener("keydown", key, true);
      window.removeEventListener("blur", leave);
      window.removeEventListener(TIPS_HIDE_EVENT, hide);
    };
  }, [enabled]);

  // Below the element, or above it when it would run off the bottom.
  useLayoutEffect(() => {
    if (!shown || !box.current) { setPos(null); return; }
    const a = shown.anchor.getBoundingClientRect();
    const b = box.current.getBoundingClientRect();
    const below = a.bottom + GAP;
    const top = below + b.height > window.innerHeight - 8 ? Math.max(8, a.top - GAP - b.height) : below;
    const left = Math.min(Math.max(8, a.left + a.width / 2 - b.width / 2), Math.max(8, window.innerWidth - b.width - 8));
    setPos({ left, top });
  }, [shown]);

  if (!shown || typeof document === "undefined") return null;
  const { tip } = shown;
  return createPortal(
    <div ref={box} role="tooltip" data-studio-tip={tip.key || "name"}
      className="pointer-events-none fixed z-[200] w-max max-w-[260px] rounded-[10px] bg-ap-ink px-3 py-2 text-left font-sans shadow-ap-soft"
      style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}>
      <div className="flex items-center gap-2">
        <span className="min-w-0 text-[12.5px] leading-snug font-semibold text-ap-card">{tip.name}</span>
        {tip.keys && (
          <span className="ml-auto flex shrink-0 gap-1">
            {tip.keys.map((k) => <kbd key={k} className="studio-mono rounded-[5px] bg-ap-card/15 px-1.5 py-px text-[11px] leading-[16px] text-ap-card">{k}</kbd>)}
          </span>
        )}
      </div>
      {tip.text && <div className="mt-0.5 text-[12px] leading-snug text-ap-card/65">{tip.text}</div>}
    </div>,
    document.body,
  );
}
