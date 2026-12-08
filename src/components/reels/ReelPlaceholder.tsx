export function ReelPlaceholder({ name, small = false }: { name: string; small?: boolean }) {
  const initial = (name.trim()[0] ?? "R").toUpperCase();
  return (
    <div aria-hidden="true" className="flex h-full w-full flex-col items-center justify-center gap-2 bg-ap-panel p-3 text-center">
      <span className={small ? "text-[16px] font-semibold text-secondary-text" : "text-[40px] font-semibold leading-none text-secondary-text"}>{initial}</span>
      {!small && <span className="line-clamp-2 text-[13px] text-secondary-text">{name}</span>}
    </div>
  );
}
