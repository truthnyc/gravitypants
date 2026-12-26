import type { ReactNode } from "react";
import { Mail } from "lucide-react";
import { StatusBadge } from "@/components/app-ui/StatusBadge";
export function ChannelCard({ name, connected, attention = false, description, children, loading = false }: { name: string; connected: boolean; attention?: boolean; description: string; children: ReactNode; loading?: boolean }) {
  return <section className="flex min-w-0 flex-col rounded-sm bg-card p-5 shadow-card">
    <div className="flex flex-wrap items-center gap-2.5"><ChannelLogo name={name} /><h2 className="text-[17px] font-semibold">{name}</h2><StatusBadge label={loading ? "Checking…" : attention ? "Needs attention" : connected ? "Connected" : "Not connected"} /></div>
    <p className="mb-4 mt-3 text-[13px] text-secondary-text">{description}</p>
    <div className="flex flex-1 flex-col justify-end gap-3">{children}</div>
  </section>;
}
function ChannelLogo({ name }: { name: string }) {
  if (name === "Campaign Monitor") return <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-control-fill text-foreground" aria-hidden><Mail className="size-6" strokeWidth={1.7} /></span>;
  return <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-control-fill text-foreground" aria-hidden>
    {name === "Meta Ads" ? <svg viewBox="0 0 32 20" className="w-7" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M16 10C12 2 9 1 6 3C1 6 0 17 5 17C10 17 12 4 16 10C20 16 22 19 26 17C31 14 31 4 27 3C22 0 20 5 16 10Z" /></svg> : name === "Google Ads" ? <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M9.5 4.5L4.5 13.5" /><path d="M14.5 4.5L19.5 13.5" /><circle cx="5" cy="18" r="2.2" fill="currentColor" stroke="none" /></svg> : name === "Shopify" ? <svg viewBox="0 0 24 26" className="h-7" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 7L19 4L22 23L2 24Z M8 6C8-1 16-1 16 5" /><text x="8" y="20" fill="currentColor" stroke="none" fontSize="14" fontWeight="bold">S</text></svg> : <svg viewBox="0 0 24 24" className="size-6" fill="currentColor"><path d="M3 3H8V10L15 3H22L13 12L22 21H15L8 14V21H3Z" /></svg>}
  </span>;
}
