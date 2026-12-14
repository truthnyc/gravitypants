import { CreativeBriefFields } from "@/components/brand/CreativeBriefFields";
import { usePlanAccess } from "@/lib/stillframe/plan";
import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, useBlocker } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listReels } from "@/lib/reels/reels.functions";
import { getWorkspaceId } from "@/lib/stillframe/workspace";
import { FORMAT_USE, logoBox } from "@/lib/stillframe/brand-preview";
import { Download, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { FontPicker } from "@/components/stillframe/FontPicker";
import { MediaImage } from "@/components/stillframe/MediaImage";
import { ElementSlider } from "@/components/editor/Inspector";
import { BrandKitsSection } from "@/components/brand/BrandKits";
import { useBrandKit, useBrandKits, useUpdateBrandKit } from "@/lib/stillframe/data";
import { loadFont } from "@/lib/stillframe/fonts";
import { uploadMedia } from "@/lib/stillframe/media";
import type { BrandKit, BrandLogo, BrandLogoRole, Format } from "@/lib/stillframe/types";
import { ANCHORS, DEFAULT_FONT } from "@/render/renderFrame";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/app/brand")({
  head: () => ({
    meta: [
      { title: "Brand kit — Gravity Pants" },
      { name: "description", content: "Keep your logos, colors and fonts in one place so every reel matches your brand." },
      { property: "og:title", content: "Brand kit — Gravity Pants" },
      { property: "og:description", content: "Logos, colors and fonts that every Gravity Pants reel reuses." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BrandKitPage,
});

const ROLE_LABEL: Record<BrandLogoRole, string> = {
  primary: "Primary · for light photos",
  reversed: "Reversed · for dark photos",
  icon: "Icon · small formats",
  other: "Other version",
};
const SLOTS: BrandLogoRole[] = ["primary", "reversed", "icon"];
const FORMATS: { f: Format; w: number; h: number }[] = [
  { f: "9:16", w: 54, h: 96 },
  { f: "4:5", w: 68, h: 85 },
  { f: "1:1", w: 84, h: 84 },
  { f: "16:9", w: 128, h: 72 },
  { f: "5:4", w: 105, h: 84 },
];

function Card({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-sm bg-card p-6 shadow-card">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {hint && <p className="mt-0.5 text-[13px] text-secondary-text">{hint}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function BrandKitPage() {
  const { data: kit, isLoading } = useBrandKit();
  if (isLoading || !kit) {
    return <main className="mx-auto max-w-[1280px] px-4 md:px-6 py-6 text-[13px] text-secondary-text sm:px-8 sm:py-10">Loading your Brand kit…</main>;
  }
  return <BrandKitEditor kit={kit} />;
}

function BrandKitEditor({ kit }: { kit: BrandKit }) {
  const update = useUpdateBrandKit();
  const paid = usePlanAccess().canUse("ai_copy");
  // Settings save as you change them; a failed save stays on screen until it is retried.
  const [failed, setFailed] = useState<Partial<BrandKit> | null>(null);
  const save = (patch: Partial<BrandKit>) =>
    update.mutate(patch, {
      onSuccess: () => { setFailed(null); toast.success("Saved", { id: "brand-kit-saved" }); },
      onError: () => setFailed((f) => ({ ...(f ?? {}), ...patch })),
    });
  const dirty = failed !== null || update.isPending;
  useBlocker({ shouldBlockFn: () => failed !== null && !window.confirm("You have unsaved changes. Leave anyway?"), enableBeforeUnload: () => dirty });

  return (
    <main className="mx-auto max-w-[1280px] space-y-5 px-4 md:px-6 pb-16 pt-6 sm:px-8 sm:pt-8">
      <div>
        <h1 className="text-[22px] font-bold tracking-[-0.02em]">Brand kit</h1>
        <p className="mt-1 text-[14px] text-secondary-text">Save logos, colors and fonts as kits. New ads start with your default kit.</p>
      </div>
      <BrandKitsSection />
      {failed && (
        <div role="alert" className="sticky top-2 z-20 flex items-center justify-between gap-3 rounded-sm border border-destructive/30 bg-card px-4 py-3 text-[13px] shadow-card">
          <span>A change didn't save.</span>
          <button type="button" onClick={() => save(failed)} disabled={update.isPending} className="rounded-lg bg-primary px-3 py-1.5 font-medium text-primary-foreground disabled:opacity-60">Try again</button>
        </div>
      )}
      {paid && <WorkspaceBrief kit={kit} save={save} />}
      <h2 className="pt-4 text-[17px] font-semibold">Every ad</h2>
      <PlacementCard kit={kit} save={save} />
      <EndCardCard kit={kit} save={save} />
      <Card title="“As seen on Aimanté” badge" hint="Optional badge for your website, press page or bio.">
        <div className="flex flex-wrap gap-6">
          {(["light", "dark"] as const).map((v) => (
            <div key={v} className="flex flex-col items-start gap-2">
              <div className={v === "dark" ? "inline-flex rounded-sm bg-ap-ink p-4" : "inline-flex rounded-sm border border-ap-hairline bg-card p-4"}>
                <img src={`/badge/${v}.svg`} alt="As seen on Aimanté" width={160} height={40} />
              </div>
              <a href={`/badge/${v}.svg`} download={`as-seen-on-aimante-${v}.svg`} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ap-blue hover:underline"><Download className="size-4" strokeWidth={1.7} />Download {v} SVG</a>
            </div>
          ))}
        </div>
        <Link to="/app/account/brand-kit" className="mt-4 inline-block text-[13px] text-ap-blue hover:underline">Get the code linked to your brand page</Link>
      </Card>
    </main>
  );
}

type SaveProps = { kit: BrandKit; save: (p: Partial<BrandKit>) => void };

function PlacementCard({ kit, save }: SaveProps) {
  const [size, setSize] = useState(kit.logo_size_pct ?? 16);
  const [sizeStatus, setSizeStatus] = useState<"idle" | "saving" | "saved">("idle");
  const saved = kit.logo_size_pct ?? 16;
  const [active, setActive] = useState<Format>("4:5");
  // Save a size still waiting in its pause if the page is left.
  const latest = useRef({ size, saved });
  latest.current = { size, saved };
  useEffect(() => () => { if (latest.current.size !== latest.current.saved) save({ logo_size_pct: latest.current.size }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (size === saved) return;
    setSizeStatus("saving");
    const t = setTimeout(() => {
      save({ logo_size_pct: size });
      setSizeStatus("saved");
    }, 600);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size]);
  const positions = kit.default_logo_positions;
  const def: Record<Format, string> = { "9:16": "top-right", "4:5": "top-right", "1:1": "top-right", "16:9": "bottom-right", "5:4": "top-right" };
  return (
    <Card title="Default logo placement" hint="Where the logo sits in each format when you start a new reel.">
      <div className="flex flex-col gap-8 md:flex-row">
      <LogoPreview format={active} anchor={positions[active] ?? def[active]} size={size} />
      <div className="flex flex-1 flex-wrap items-end gap-x-8 gap-y-6">
        {FORMATS.map(({ f, w, h }) => {
          const cur = positions[f] ?? def[f];
          return (
            <div key={f} className="flex flex-col items-center gap-2">
              <div className="grid grid-cols-3 grid-rows-3 gap-0.5 rounded-sm bg-control-fill p-1.5" style={{ width: w + 12, height: h + 12 }}>
                {ANCHORS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-label={`${f} ${a.replace(/-/g, " ")}`}
                    aria-pressed={cur === a}
                    onClick={() => { setActive(f); save({ default_logo_positions: { ...positions, [f]: a } }); }}
                    className="flex items-center justify-center rounded-[2px] hover:bg-card"
                  >
                    <span className={cn("rounded-full", cur === a ? "size-2.5 bg-el-logo" : "size-1.5 bg-secondary-text/40")} />
                  </button>
                ))}
              </div>
              <button type="button" onClick={() => setActive(f)} className={cn("flex flex-col items-center leading-tight", active === f ? "text-foreground" : "text-secondary-text")}>
                <span className="text-[12px] font-medium nums">{f} {FORMAT_USE[f].use}</span>
                <span className={cn("mt-0.5 h-4 text-[10px]", FORMAT_USE[f].meta ? "rounded-[4px] bg-ap-blue/10 px-1.5 text-ap-blue" : "")}>{FORMAT_USE[f].meta ? "Best for Meta ads" : ""}</span>
              </button>
            </div>
          );
        })}
        <div className="min-w-[240px] flex-1 space-y-1.5">
          <div className="flex items-baseline justify-between text-[12px] font-medium text-secondary-text">
            <span>Size</span>
            <span className="text-foreground nums">{size}% of width</span>
          </div>
          <ElementSlider
            name="Default logo size"
            color="var(--el-logo)"
            min={5}
            max={100}
            value={size}
            onChange={(v) => setSize(v)}
            left={<span className="size-2.5 rounded-[2px] bg-secondary-text/50" />}
            right={<span className="size-4 rounded-[3px] bg-secondary-text/50" />}
          />
          <p className="h-4 text-right text-[11px] text-secondary-text" aria-live="polite">
            {sizeStatus === "saving" ? "Saving…" : sizeStatus === "saved" ? "Saved" : ""}
          </p>
        </div>
      </div>
      </div>
    </Card>
  );
}

function EndCardCard({ kit, save }: SaveProps) {
  const [cta, setCta] = useState(kit.end_card.cta_text ?? "");
  const on = Boolean(kit.end_card.enabled);
  const logo = useDefaultLogo();
  const latest = useRef({ cta, saved: kit.end_card });
  latest.current = { cta, saved: kit.end_card };
  useEffect(() => () => { const l = latest.current; if (l.cta !== (l.saved.cta_text ?? "")) save({ end_card: { ...l.saved, cta_text: l.cta } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Card title="End card" hint="A 1.5 second closing frame with your logo and a call to action.">
      <div className="flex items-start gap-4">
      <div aria-hidden className={cn("relative flex aspect-[4/5] w-16 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-sm border border-ap-hairline bg-card p-1.5 transition-opacity", !on && "opacity-40")}>
        {logo ? <MediaImage path={logo} alt="" className="max-h-6 max-w-[80%] object-contain" /> : <span className="rounded-[2px] border border-dashed border-secondary-text/50 px-1 text-[8px] text-secondary-text">Logo</span>}
        <span className="line-clamp-2 text-center text-[7px] leading-tight text-secondary-text">{on ? cta || "Shop now" : "Off"}</span>
      </div>
      <div className="flex-1">
      <label className="flex items-center justify-between text-[14px]">
        Add an end card to new ads
        <Switch checked={on} onCheckedChange={(v) => save({ end_card: { ...kit.end_card, enabled: v } })} className="data-[state=checked]:bg-toggle-on" />
      </label>
      {on && (
        <div className="mt-4 space-y-1.5">
          <div className="text-[12px] font-medium text-secondary-text">Call to action</div>
          <Input
            value={cta}
            placeholder="Shop now at yourstore.com"
            onChange={(e) => setCta(e.target.value)}
            onBlur={() => cta !== kit.end_card.cta_text && save({ end_card: { ...kit.end_card, cta_text: cta } })}
            className="h-9 max-w-[420px] rounded-sm"
          />
        </div>
      )}
      </div>
      </div>
    </Card>
  );
}

function useDefaultLogo(): string | null {
  const { data: kits } = useBrandKits();
  const k = kits?.find((x) => x.is_default) ?? kits?.[0];
  return k?.logo_url ?? null;
}

const RATIO: Record<Format, string> = { "9:16": "9 / 16", "4:5": "4 / 5", "1:1": "1 / 1", "16:9": "16 / 9", "5:4": "5 / 4" };

/** Sample frame with the logo at the chosen corner and size; updates before anything saves. */
function LogoPreview({ format, anchor, size }: { format: Format; anchor: string; size: number }) {
  const list = useServerFn(listReels);
  const ws = getWorkspaceId();
  const { data: thumb } = useQuery({
    queryKey: ["brand-preview-thumb", ws],
    queryFn: async () => (await list({ data: { workspaceId: ws, search: {}, cursor: null } })).rows.find((r) => r.thumb)?.thumb ?? null,
    staleTime: 5 * 60_000,
  });
  const logo = useDefaultLogo();
  const wide = format === "16:9" || format === "5:4";
  return (
    <figure className="flex shrink-0 flex-col items-center gap-2">
      <div className={cn("relative overflow-hidden rounded-sm bg-control-fill", wide ? "w-[240px]" : "h-[240px]")} style={{ aspectRatio: RATIO[format] }}>
        {thumb ? <img src={thumb} alt="" className="absolute inset-0 size-full object-cover" /> : <div className="absolute inset-0 bg-gradient-to-br from-control-fill to-secondary-text/20" />}
        <div className="absolute" style={logoBox(anchor, size)}>
          {logo ? <MediaImage path={logo} alt="Your logo" className="w-full object-contain" /> : <div className="flex aspect-[3/1] w-full items-center justify-center rounded-[2px] border border-dashed border-card bg-card/70 text-[9px] text-secondary-text">Logo</div>}
        </div>
      </div>
      <figcaption className="text-[12px] text-secondary-text nums">Preview · {format} {FORMAT_USE[format].use}</figcaption>
    </figure>
  );
}

function WorkspaceBrief({ kit, save }: SaveProps) {
 const [brief, setBrief] = useState(kit.brief ?? {});
 return <div onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && JSON.stringify(brief) !== JSON.stringify(kit.brief ?? {})) save({brief}); }}><CreativeBriefFields brief={brief} onChange={setBrief} /></div>;
}
