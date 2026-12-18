/**
 * The studio control kit: the only controls used for settings on the five reel steps.
 * Row, PillSwitch, DropdownPill, RangeSlider, picture tiles, OutlineButton, Toggle, PositionPicker, Chip.
 * Every control shows the same keyboard focus ring (3px blue at 20%, `shadow-ap-focus` inside `.ap-flow`).
 */
import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const FOCUS = "outline-hidden focus-visible:shadow-ap-focus";

/* 1. Row: label left, control right, min-height 32px. `wide` puts the control on its own full-width line,
      with an optional mono value on the right of the label (sliders). */
export function SettingRow({ label, value, wide, children, className }: { label: React.ReactNode; value?: React.ReactNode; wide?: boolean | undefined; children?: React.ReactNode; className?: string }) {
  if (wide) {
    return (
      <div data-setting={typeof label === "string" ? label : undefined} className={cn("space-y-2", className)}>
        <div className="flex min-h-5 items-baseline justify-between gap-3 text-[13px] text-ap-body">
          <span>{label}</span>
          {value !== undefined && <span className="studio-mono text-[12px] text-ap-ink">{value}</span>}
        </div>
        {children}
      </div>
    );
  }
  return (
    <div data-setting={typeof label === "string" ? label : undefined} className={cn("flex min-h-8 items-center justify-between gap-3", className)}>
      <span className="shrink-0 text-[13px] text-ap-body">{label}</span>
      <div className="flex min-w-0 items-center justify-end">{children}</div>
    </div>
  );
}

/* 2. Pill switch: grey track, radius 999, 3px padding; the selected option is a white pill with a soft shadow. */
export function PillSwitch<T extends string | number>({ value, options, onChange, label, fill, disabled, className, tip }: {
  /** Key in the tooltip map (tips.ts) for the whole switch. */
  tip?: string | undefined;
  value: T | null;
  options: { value: T; label: React.ReactNode; sub?: React.ReactNode }[];
  onChange: (v: T) => void;
  /** Accessible name of the group. */
  label?: string | undefined;
  /** Stretch to the full width with equal options. */
  fill?: boolean | undefined;
  disabled?: boolean | undefined;
  className?: string | undefined;
}) {
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"];
    if (!keys.includes(e.key)) return;
    const radios = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]'));
    const index = radios.indexOf(e.target as HTMLButtonElement);
    if (index < 0) return;
    e.preventDefault();
    const next = e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : (index + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    const option = options[next];
    if (!option) return;
    onChange(option.value);
    radios[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} data-tip={tip} onKeyDown={onKeyDown} className={cn("gap-[3px] rounded-full bg-ap-panel p-[3px]", fill ? "flex w-full" : "inline-flex", disabled && "opacity-50", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={on} disabled={disabled} onClick={() => onChange(o.value)}
            className={cn("flex min-h-[26px] min-w-0 flex-col items-center justify-center rounded-full px-3 py-0.5 text-[12.5px] leading-tight whitespace-nowrap text-ap-ink transition-colors", fill && "flex-1 px-1.5", FOCUS,
              on ? "bg-ap-card font-semibold shadow-ap-soft" : "font-medium hover:text-ap-blue")}>
            {o.label}
            {o.sub && <span className="studio-mono text-[10.5px] font-normal text-ap-muted">{o.sub}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** The grey pill a dropdown sits in; also used for buttons that open a picker (font). */
export const dropdownPillClass = cn("h-8 min-h-0 w-full min-w-0 appearance-none truncate rounded-full bg-ap-panel pr-8 pl-3.5 text-left text-[13px] font-medium text-ap-ink hover:bg-ap-inner disabled:opacity-50", FOCUS);

/* 3. Dropdown pill: a native select styled as a grey pill with a chevron. */
export const DropdownPill = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement> & { fill?: boolean }>(
  ({ className, fill, children, ...p }, ref) => (
    <span className={cn("relative min-w-0", fill ? "flex w-full" : "inline-flex max-w-full")}>
      <select ref={ref} className={cn(dropdownPillClass, className)} {...p}>{children}</select>
      <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2 text-ap-muted" strokeWidth={1.7} />
    </span>
  ),
);
DropdownPill.displayName = "DropdownPill";

/* 4. Slider: native range; 4px track filled in blue up to the value through --p, 18px white thumb with a blue border.
      `left` / `right` sit at the two ends (small and large "A", or − / + buttons). */
export function RangeSlider({ label, min, max, step = 1, value, onChange, onCommit, left, right, disabled }: {
  label: string; min: number; max: number; step?: number; value: number;
  onChange: (v: number) => void;
  /** Called when a drag or key press ends. */
  onCommit?: (v: number) => void;
  left?: React.ReactNode; right?: React.ReactNode; disabled?: boolean;
}) {
  const p = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const commit = (e: React.SyntheticEvent<HTMLInputElement>) => onCommit?.(Number(e.currentTarget.value));
  return (
    <div className="flex items-center gap-2.5">
      {left}
      <input type="range" aria-label={label} min={min} max={max} step={step} value={value} disabled={disabled}
        className="studio-range min-w-0 flex-1" style={{ "--p": p } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
      {right}
    </div>
  );
}

/** Round − / + button for the ends of a slider. */
export function SliderStep({ label, onClick, children, disabled }: { label: string; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={cn("grid size-7 min-h-0 min-w-0 shrink-0 place-items-center rounded-full bg-ap-panel text-ap-ink hover:bg-ap-inner disabled:opacity-40", FOCUS)}>{children}</button>;
}

/* 5. Picture tiles: 3-column grid of 4:3 tiles, radius 10, number badge bottom-left, blue ring when selected. */
export function PictureTiles({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("grid grid-cols-3 gap-2.5", className)} {...p} />;
}
export const pictureTileClass = (selected?: boolean) =>
  cn("relative block aspect-[4/3] w-full min-h-0 min-w-0 overflow-hidden rounded-[10px] bg-ap-media p-0", FOCUS, selected ? "ring-2 ring-ap-blue" : "ring-1 ring-ap-inner");
export function PictureBadge({ children }: { children: React.ReactNode }) {
  return <span className="studio-mono pointer-events-none absolute bottom-1.5 left-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ap-ink/75 px-1 text-[10.5px] font-semibold text-ap-card">{children}</span>;
}
export function PictureTile({ selected, badge, caption, className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean; badge?: React.ReactNode; caption?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <button type="button" aria-pressed={selected} className={cn(pictureTileClass(selected), className)} {...p}>
        {children}
        {badge !== undefined && <PictureBadge>{badge}</PictureBadge>}
      </button>
      {caption && <div className="mt-1 truncate text-center text-[11.5px] text-ap-body">{caption}</div>}
    </div>
  );
}

/* 6. Outline button: full-width pill with an inset 1px line. */
export const OutlineButton = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(
  ({ className, type = "button", ...p }, ref) => (
    <button ref={ref} type={type} className={cn("flex h-9 min-h-0 w-full items-center justify-center gap-1.5 rounded-full bg-ap-card px-4 text-[13px] font-medium text-ap-ink ring-1 ring-ap-hairline ring-inset hover:bg-ap-panel disabled:pointer-events-none disabled:opacity-50", FOCUS, className)} {...p} />
  ),
);
OutlineButton.displayName = "OutlineButton";

/* 7. Switch: a 38×22 pill, green when on. */
export function Toggle({ checked, onCheckedChange, className, ...p }: { checked: boolean; onCheckedChange: (v: boolean) => void } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange">) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onCheckedChange(!checked)}
      className={cn("relative h-[22px] min-h-0 w-[38px] min-w-0 shrink-0 rounded-full transition-colors disabled:opacity-50", FOCUS, checked ? "bg-ap-green" : "bg-ap-switch-off", className)} {...p}>
      <span className={cn("absolute top-0.5 left-0.5 size-[18px] rounded-full bg-ap-card shadow-ap-knob transition-transform motion-reduce:transition-none", checked && "translate-x-4")} />
    </button>
  );
}

/* 8. 3×3 position picker. */
export function PositionPicker<T extends string>({ value, anchors, onChange, labelOf }: { value: string; anchors: readonly T[]; onChange: (a: T) => void; labelOf: (a: T) => string }) {
  return (
    <div role="group" aria-label="Position" className="grid w-[96px] shrink-0 grid-cols-3 gap-1 rounded-[10px] bg-ap-panel p-1">
      {anchors.map((a) => {
        const on = value === a;
        return (
          <button key={a} type="button" aria-label={labelOf(a)} aria-pressed={on} onClick={() => onChange(a)}
            className={cn("grid size-7 min-h-0 min-w-0 place-items-center rounded-[7px]", FOCUS, on ? "bg-ap-blue" : "hover:bg-ap-card")}>
            <span className={cn("size-2 rounded-full", on ? "bg-ap-card" : "bg-ap-switch-off")} />
          </button>
        );
      })}
    </div>
  );
}

/* 9. Chip: small pill with an inset border; blue-soft and blue when selected. Without onClick it is a label. */
export function Chip({ selected, onClick, children, className, ...p }: { selected?: boolean | undefined; onClick?: (() => void) | undefined; children: React.ReactNode; className?: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "children" | "className">) {
  const cls = cn("inline-flex h-7 min-h-0 min-w-0 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] font-medium whitespace-nowrap ring-1 ring-inset",
    selected ? "bg-ap-soft-blue text-ap-blue ring-ap-blue/35" : "bg-ap-card text-ap-body ring-ap-hairline", className);
  if (!onClick) return <span className={cls}>{children}</span>;
  return <button type="button" aria-pressed={selected} onClick={onClick} className={cn(cls, FOCUS, !selected && "hover:text-ap-ink")} {...p}>{children}</button>;
}
