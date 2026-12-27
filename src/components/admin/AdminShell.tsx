import type { ReactNode } from "react";
import { PageBreadcrumbs } from "@/components/site/PageBreadcrumbs";
import { Link } from "@tanstack/react-router";
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { pendingBrandRequestCount } from '@/lib/directory/applications.functions';
import { BookOpen, BarChart3, ChevronLeft, Clapperboard, FileClock, Home, Inbox, LayoutDashboard, LayoutTemplate, Mail, ShieldCheck, Store, Users, Video , Search, Tags, LayoutGrid } from "lucide-react";

const NAV = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/admin/marketing", label: "Marketing Hub", icon: Mail },
  { to: "/admin/clients", label: "Clients", icon: Users },
  { to: "/admin/onboarding", label: "Client onboarding", icon: Users },
  { to: "/admin/business-legacy", label: "Business (legacy)", icon: Users },
  { to: "/admin/shopify-stores", label: "Shopify stores", icon: Store },
  { to: "/admin/templates", label: "Templates", icon: LayoutTemplate },
  { to: "/admin/blog", label: "Blog drafts", icon: BookOpen },
  { to: "/admin/published", label: "Published reels", icon: Clapperboard },
  { to: "/admin/reels", label: "Website Reels", icon: Clapperboard },
  { to: "/admin/instagram", label: "Instagram feed", icon: Video },
  { to: "/admin/directory", label: "Directory", icon: Search },
  { to: "/admin/brand-applications", label: "Brand requests", icon: Inbox },
  { to: "/admin/support", label: "Client messages", icon: Mail },
  { to: "/admin/directory-settings", label: "Directory settings", icon: LayoutGrid },
  { to: "/admin/moods", label: "Moods", icon: Tags },
  { to: "/admin/categories", label: "Categories", icon: LayoutGrid },
  { to: "/admin/guides", label: "Guides", icon: BookOpen },
  { to: "/admin/homepage", label: "Homepage", icon: Home },
  { to: "/admin/newsletter", label: "Newsletter", icon: Mail },
  { to: "/admin/exports", label: "Exports", icon: Video },
  { to: "/admin/admins", label: "Admins", icon: ShieldCheck },
  { to: "/admin/audit", label: "Audit Log", icon: FileClock },
] as const;

export function AdminShell({ children }: { children: ReactNode }) {
  const count = useServerFn(pendingBrandRequestCount);
  const pending = useQuery({ queryKey: ['admin', 'brand-request-count'], queryFn: () => count(), refetchInterval: 60_000 });
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="sticky top-0 z-30 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-2 text-[15px] font-semibold">
            <ShieldCheck className="size-4 text-primary" strokeWidth={1.7} />
            Gravity Pants Admin
          </div>
          <Link to="/app/reels" className="inline-flex h-11 items-center gap-1 rounded-lg px-3 text-[14px] font-medium text-primary hover:bg-control-fill">
            <ChevronLeft className="size-4" strokeWidth={1.7} />
            Back to app
          </Link>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-[1320px] flex-col gap-5 px-4 py-6 sm:px-8 lg:flex-row lg:gap-8 lg:py-8">
        <nav aria-label="Admin" className="min-w-0 shrink-0 lg:w-[200px]">
          <ul className="flex gap-1 overflow-x-auto pb-1 lg:block lg:space-y-0.5">
            {NAV.map((n) => (
              <li key={n.to} className="shrink-0">
                <Link
                  to={n.to}
                  activeOptions={{ exact: "exact" in n }}
                  className="flex h-11 items-center gap-2.5 rounded-lg px-3 text-[14px] text-foreground data-[status=active]:bg-card data-[status=active]:font-semibold data-[status=active]:shadow-card lg:h-9 lg:hover:bg-control-fill"
                >
                  <n.icon className="size-4" strokeWidth={1.7} />
                  {n.label}
                  {n.to === '/admin/brand-applications' && <span className="ml-auto rounded-lg bg-primary/10 px-1.5 text-[12px] text-primary tabular-nums" aria-label={`${pending.data ?? 0} pending requests`}>{pending.data ?? 0}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <main className="min-w-0 flex-1"><PageBreadcrumbs area="admin" />{children}</main>
      </div>
    </div>
  );
}

export function PageTitle({ title, sub, right }: { title: string; sub?: string | undefined; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-[26px] font-bold tracking-[-0.02em] sm:text-[28px]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-secondary-text">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`overflow-x-auto rounded-sm bg-card p-4 shadow-card sm:p-5 ${className}`}>{children}</section>;
}

export const fmtDate = (s: string | null | undefined) => (s ? new Date(s).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");
export const fmtDateTime = (s: string | null | undefined) =>
  s ? new Date(s).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "—";
export const fmtBytes = (n: number) =>
  n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : n < 1073741824 ? `${(n / 1048576).toFixed(1)} MB` : `${(n / 1073741824).toFixed(2)} GB`;
export const fmtMoney = (cents: number) => `$${(cents / 100).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

const PLAN_LABEL: Record<string, string> = { trial: "Trial", none: "No plan", simple: "Simple", simple_yearly: "Simple Yearly", business: "Business (legacy)", business_yearly: "Business (legacy) Yearly" };
export const planLabel = (p: string) => PLAN_LABEL[p] ?? p;
const STATUS_LABEL: Record<string, string> = { trialing: "Trial", active: "Active", past_due: "Payment problem", canceled: "Canceled", suspended: "Paused", none: "—" };
export const statusLabel = (s: string) => STATUS_LABEL[s] ?? s;

export function Pill({ children, tone = "plain" }: { children: ReactNode; tone?: "plain" | "good" | "bad" | "accent" }) {
  const cls = {
    plain: "bg-control-fill text-foreground",
    good: "bg-success-soft text-success-text",
    bad: "bg-destructive/10 text-destructive",
    accent: "bg-primary/10 text-primary",
  }[tone];
  return <span className={`inline-flex h-6 items-center rounded-lg px-2 text-[12px] font-medium ${cls}`}>{children}</span>;
}

export const statusTone = (s: string): "plain" | "good" | "bad" | "accent" =>
  s === "active" ? "good" : s === "past_due" || s === "suspended" ? "bad" : s === "trialing" ? "accent" : "plain";
