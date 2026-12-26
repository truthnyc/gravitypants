import { useId, type ReactNode } from "react";
import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/app-ui/StatusBadge";

export type ChannelRowStatus = "loading" | "error" | "off" | "on" | "attention";

/** One bordered container per kind of channel; rows are separated by hairlines. */
export function ChannelGroup({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return <section aria-labelledby={id}>
    <h2 id={id} className="mb-2 text-[13px] font-semibold text-secondary-text">{title}</h2>
    <ul className="divide-y divide-border rounded-sm border border-border bg-card">{children}</ul>
  </section>;
}

/** Icon, name, one line of detail, status and the row's action. Every row is the same height on desktop. */
export function ChannelRow({ id, name, status, detail, onRetry, children }: { id?: string; name: string; status: ChannelRowStatus; detail: string; onRetry?: () => void; children?: ReactNode }) {
  const loading = status === "loading", failed = status === "error";
  return <li id={id} aria-busy={loading} data-channel-row={name} data-status={status} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 px-4 py-4 lg:h-[76px] lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-4 lg:px-5 lg:py-0">
    <ChannelLogo name={name} />
    <div className="min-w-0">
      <h3 className="truncate text-[15px] font-semibold">{name}</h3>
      {loading ? <p className="mt-1.5"><span className="sr-only">Checking {name}…</span><span aria-hidden className="block h-3 w-40 max-w-full animate-pulse rounded-sm bg-control-fill" /></p>
        : <p role={failed ? "alert" : undefined} title={detail} className={`mt-0.5 break-words text-[13px] lg:truncate ${status === "attention" ? "text-ap-amber" : "text-secondary-text"}`}>{detail}</p>}
    </div>
    <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 lg:col-span-1 lg:flex-nowrap lg:justify-end">
      <div className="flex shrink-0">{status === "on" ? <StatusBadge label="Connected" /> : status === "attention" ? <StatusBadge label="Needs attention" /> : null}</div>
      <div className="flex min-w-0 flex-wrap items-center justify-end gap-2 lg:max-w-[272px] lg:flex-nowrap">
        {failed ? <Button variant="outline" className="min-h-11 lg:min-h-0" aria-label={`Try checking ${name} again`} onClick={onRetry}>Try again</Button> : loading ? null : children}
      </div>
    </div>
  </li>;
}

/** Shown in place of a button when this person may not change the connection. */
export function RowReason({ children }: { children: ReactNode }) {
  return <p className="min-w-0 text-[12px] leading-snug text-secondary-text lg:text-right">{children}</p>;
}

export function RowButton({ label, name, primary = false, ...rest }: { label: string; name: string; primary?: boolean; disabled?: boolean; onClick: () => void; "data-cta"?: string }) {
  return <Button variant={primary ? "default" : "outline"} className="min-h-11 whitespace-nowrap lg:min-h-0" aria-label={`${label} ${name}`} {...rest}>{label}</Button>;
}

/** The Meta mark used on Channels rows and on the reel page's Meta buttons. */
export function MetaMark({ className }: { className?: string }) {
  return <svg viewBox="0 0 32 20" className={className} fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M16 10C12 2 9 1 6 3C1 6 0 17 5 17C10 17 12 4 16 10C20 16 22 19 26 17C31 14 31 4 27 3C22 0 20 5 16 10Z" /></svg>;
}

function ChannelLogo({ name }: { name: string }) {
  if (name === "Campaign Monitor") return <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-control-fill text-foreground" aria-hidden><Mail className="size-6" strokeWidth={1.7} /></span>;
  return <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-control-fill text-foreground" aria-hidden>
    {name === "Meta Ads" ? <MetaMark className="w-7" /> : name === "Google Ads" ? <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M9.5 4.5L4.5 13.5" /><path d="M14.5 4.5L19.5 13.5" /><circle cx="5" cy="18" r="2.2" fill="currentColor" stroke="none" /></svg> : name === "Shopify" ? <svg viewBox="0 0 24 26" className="h-7" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7L19 4L22 23L2 24Z M8 6C8-1 16-1 16 5" /><text x="8" y="20" fill="currentColor" stroke="none" fontSize="14" fontWeight="bold">S</text></svg> : <svg viewBox="0 0 24 24" className="size-6" fill="currentColor"><path d="M3 3H8V10L15 3H22L13 12L22 21H15L8 14V21H3Z" /></svg>}
  </span>;
}
