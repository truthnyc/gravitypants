import { useEffect, useState } from "react";
import { SIZED_WIDTHS, shrinkPhoto, sizedPhotoPath } from "@/lib/site/sized-photo";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PageTitle } from "@/components/admin/AdminShell";
import { CollapsibleCard } from "@/components/admin/CollapsibleCard";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { getHomepageAdmin, saveHomepageSection } from "@/lib/site/homepage.functions";
import { listAdminReels, type AdminReel } from "@/lib/stillframe/admin-reels.functions";
import { listSiteReels } from "@/lib/site/reels.functions";
import type { SiteReel } from "@/lib/site/reels";
import { DEFAULT_EXAMPLE, DEFAULT_HERO, DEFAULT_QUOTE, DEFAULT_CAROUSEL, DEFAULT_EXPORTED, type HomeExported, photoSrc, CAROUSEL_SPEED_MIN, CAROUSEL_SPEED_MAX, carouselSpeed, HERO_SPACE_MIN, HERO_SPACE_MAX, heroSpace, HERO_PHOTOS_MAX, type HomeCarousel, type ExampleOfWeek, type HomeHero, type HomeQuote, type SitePhoto } from "@/lib/site/homepage";

export const Route = createFileRoute("/_authenticated/admin/homepage")({
  head: () => ({ meta: [
    { title: "Homepage — Gravity Pants Admin" },
    { name: "description", content: "Edit the home banner and the Example of the week." },
    { property: "og:title", content: "Homepage — Gravity Pants Admin" },
    { property: "og:description", content: "Edit the home banner and the Example of the week." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: HomepageAdmin,
});

async function uploadPhoto(file: File) {
  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `homepage/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("site-reels").upload(path, file, { contentType: file.type || "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  // Smaller copies for the public pages; if one cannot be made the page shows the next larger one.
  for (const width of SIZED_WIDTHS) {
    const small = await shrinkPhoto(file, width);
    if (small) await supabase.storage.from("site-reels").upload(sizedPhotoPath(path.slice("homepage/".length), width), small, { contentType: "image/webp", upsert: true }).catch(() => undefined);
  }
  return { ref: `site-reels:${path}`, src: URL.createObjectURL(file) };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block space-y-1.5"><span className="text-[13px] font-medium text-secondary-text">{label}</span>{children}</label>;
}

function ReelPick({ value, reels, client, onChange }: { value: string | null; reels: AdminReel[]; client: SiteReel[]; onChange: (v: string | null) => void }) {
  return (
    <select className="h-11 w-full rounded-sm border border-border bg-card px-3 text-[14px]" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">Purl Soho — Japanese Denim Cotton (default)</option>
      <optgroup label="Website reels">
        {reels.map((r) => <option key={r.id} value={r.id} disabled={!r.published}>{r.brand} — {r.title}{r.published ? "" : " (not published)"}</option>)}
      </optgroup>
      {client.length > 0 && (
        <optgroup label="Featured from the Directory">
          {client.map((r) => <option key={r.id} value={r.id}>{r.brand} — {r.title}</option>)}
        </optgroup>
      )}
    </select>
  );
}

function Photos({ photos, max, onChange }: { photos: SitePhoto[]; max: number; onChange: (p: SitePhoto[]) => void }) {
  const [busy, setBusy] = useState<number | null>(null);
  const set = (i: number, p: Partial<SitePhoto>) => onChange(photos.map((x, j) => (j === i ? { ...x, ...p } : x)));
  const slots = Array.from({ length: Math.min(max, photos.length + 1) }, (_, i) => photos[i]);
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      {slots.map((p, i) => (
        <div key={i} className="space-y-2">
          <label className="relative flex aspect-[4/5] cursor-pointer items-center justify-center overflow-hidden rounded-sm bg-control-fill">
            {p ? <img src={photoSrc(p)} alt={p.alt} className="size-full object-cover" /> : <Upload className="size-5 text-secondary-text" strokeWidth={1.7} />}
            <span className="absolute bottom-2 left-2 rounded-lg bg-card/90 px-2 py-1 text-[12px] font-medium">{busy === i ? "Uploading…" : p ? "Replace" : "Add photo"}</span>
            <input type="file" accept="image/*" aria-label={`Photo ${i + 1}`} disabled={busy !== null} className="sr-only" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              setBusy(i);
              try {
                const up = await uploadPhoto(f);
                if (p) set(i, up); else onChange([...photos, { ...up, alt: "" }]);
              } catch (err) { toast.error(err instanceof Error ? err.message : "Upload failed"); } finally { setBusy(null); }
            }} />
          </label>
          {p && <Input placeholder="Describe the photo" value={p.alt} maxLength={200} onChange={(e) => set(i, { alt: e.target.value })} />}
          {p && max > 1 && photos.length > 1 && <Button type="button" variant="ghost" size="sm" disabled={busy !== null} className="text-destructive" onClick={() => onChange(photos.filter((_, j) => j !== i))}>Remove</Button>}
        </div>
      ))}
    </div>
  );
}

function HomepageAdmin() {
  const qc = useQueryClient();
  const router = useRouter();
  const load = useServerFn(getHomepageAdmin);
  const loadReels = useServerFn(listAdminReels);
  const save = useServerFn(saveHomepageSection);
  const content = useQuery({ queryKey: ["admin", "homepage"], queryFn: () => load() });
  const reels = useQuery({ queryKey: ["admin", "reels"], queryFn: () => loadReels() });
  const featured = useQuery({ queryKey: ["site-reels-all"], queryFn: () => listSiteReels() });
  const client = (featured.data ?? []).filter((r) => r.source === "client");
  const [hero, setHero] = useState<HomeHero>(DEFAULT_HERO);
  const [ex, setEx] = useState<ExampleOfWeek>(DEFAULT_EXAMPLE);
  const [quote, setQuote] = useState<HomeQuote>(DEFAULT_QUOTE);
  const [carousel, setCarousel] = useState<HomeCarousel>(DEFAULT_CAROUSEL);
  const [exported, setExported] = useState<HomeExported>(DEFAULT_EXPORTED);
  const [chipText, setChipText] = useState(DEFAULT_EXPORTED.chips.join(", "));
  const [saving, setSaving] = useState<string | null>(null);
  useEffect(() => { if (content.data) { setHero(content.data.hero); setEx(content.data.example); setQuote(content.data.quote); setCarousel(content.data.carousel ?? DEFAULT_CAROUSEL); const x = content.data.exported ?? DEFAULT_EXPORTED; setExported(x); setChipText(x.chips.join(", ")); } }, [content.data]);

  const strip = (ps: SitePhoto[]) => ps.map(({ ref, alt }) => ({ ref, alt }));
  async function run(key: "home_hero" | "example_of_week" | "home_quote" | "home_carousel" | "home_exported", value: unknown, msg: string) {
    setSaving(key);
    try {
      await save({ data: { key, value } as never });
      toast.success(msg);
      await qc.invalidateQueries({ queryKey: ["admin", "homepage"] });
      // Drop the cached homepage so the banner and phone reel show the new choice right away.
      await router.invalidate();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); } finally { setSaving(null); }
  }
  const h = (k: keyof HomeHero) => (e: { target: { value: string } }) => setHero({ ...hero, [k]: e.target.value });
  const list = reels.data ?? [];

  if (content.isLoading) return <p className="text-[14px] text-secondary-text">Loading…</p>;
  return (
    <div className="space-y-6">
      <PageTitle title="Homepage" sub="Changes show on the live site as soon as you save." />
      <CollapsibleCard title="Home banner" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Announcement"><Input value={hero.announcement} maxLength={120} onChange={h("announcement")} /></Field>
          <Field label="Announcement link text"><Input value={hero.announcementLink} maxLength={60} onChange={h("announcementLink")} /></Field>
          <Field label="Headline, first line"><Input value={hero.line1} maxLength={60} onChange={h("line1")} /></Field>
          <Field label="Headline, second line (blue)"><Input value={hero.line2} maxLength={60} onChange={h("line2")} /></Field>
        </div>
        <Field label="Paragraph"><Textarea value={hero.lede} maxLength={400} rows={3} onChange={h("lede")} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Main button"><Input value={hero.primary} maxLength={40} onChange={h("primary")} /></Field>
          <Field label="Second button"><Input value={hero.secondary} maxLength={40} onChange={h("secondary")} /></Field>
        </div>
        <Field label="Line under the buttons"><Input value={hero.note} maxLength={200} onChange={h("note")} /></Field>
        <Field label="Reel in the phone"><ReelPick value={hero.reelId} reels={list} client={client} onChange={(reelId) => setHero({ ...hero, reelId })} /></Field>
        <Field label={`Tilted photos (up to ${HERO_PHOTOS_MAX})`}><Photos photos={hero.photos} max={HERO_PHOTOS_MAX} onChange={(photos) => setHero({ ...hero, photos })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Space above the banner (px)"><Input type="number" min={HERO_SPACE_MIN} max={HERO_SPACE_MAX} className="tabular-nums" value={hero.spaceTop} onChange={(e) => setHero({ ...hero, spaceTop: heroSpace(e.target.value) })} /></Field>
          <Field label="Space below the banner (px)"><Input type="number" min={HERO_SPACE_MIN} max={HERO_SPACE_MAX} className="tabular-nums" value={hero.spaceBottom} onChange={(e) => setHero({ ...hero, spaceBottom: heroSpace(e.target.value) })} /></Field>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving !== null || !hero.photos.length || hero.photos.length > HERO_PHOTOS_MAX} onClick={() => run("home_hero", { ...hero, photos: strip(hero.photos) }, "Home banner saved")}>{saving === "home_hero" ? "Saving…" : "Save"}</Button>
          <Button variant="outline" disabled={saving !== null} onClick={() => run("home_hero", null, "Home banner reset")}>Reset to default</Button>
        </div>
      </CollapsibleCard>
      <CollapsibleCard title="Exported card" sub="The small card beside the phone in the home banner. Empty fields are hidden." className="space-y-4">
        <label className="flex items-center justify-between gap-4"><span className="text-[14px]">Show the card</span><Switch checked={exported.visible} onCheckedChange={(visible) => setExported({ ...exported, visible })} /></label>
        <Field label="Small label"><Input value={exported.label} maxLength={40} onChange={(e) => setExported({ ...exported, label: e.target.value })} /></Field>
        <Field label="Tags, separated by commas (up to 8)"><Input value={chipText} onChange={(e) => setChipText(e.target.value)} /></Field>
        <Field label="Line with the check mark"><Input value={exported.note} maxLength={120} onChange={(e) => setExported({ ...exported, note: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving !== null} onClick={() => run("home_exported", { ...exported, chips: chipText.split(",").map((c) => c.trim().slice(0, 20)).filter(Boolean).slice(0, 8) }, "Exported card saved")}>{saving === "home_exported" ? "Saving…" : "Save"}</Button>
          <Button variant="outline" disabled={saving !== null} onClick={() => run("home_exported", null, "Exported card reset")}>Reset to default</Button>
        </div>
      </CollapsibleCard>
      <CollapsibleCard title="Reel carousel" sub="The “Made with Gravity Pants” carousel. Reels and their order come from Website reels." className="space-y-4">
        <label className="flex items-center justify-between gap-4"><span className="text-[14px]">Show the carousel</span><Switch checked={carousel.visible} onCheckedChange={(visible) => setCarousel({ ...carousel, visible })} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Small label above"><Input value={carousel.eyebrow} maxLength={60} onChange={(e) => setCarousel({ ...carousel, eyebrow: e.target.value })} /></Field>
          <Field label="Headline"><Input value={carousel.heading} maxLength={120} onChange={(e) => setCarousel({ ...carousel, heading: e.target.value })} /></Field>
          <Field label="Number of reels (0 = all)"><Input type="number" min={0} max={48} className="tabular-nums" value={carousel.maxReels} onChange={(e) => setCarousel({ ...carousel, maxReels: Math.max(0, Math.min(48, Math.round(Number(e.target.value) || 0))) })} /></Field>
        </div>
        <Field label={`Speed — one full trip takes ${carousel.speedSeconds} seconds`}>
          <div className="flex items-center gap-3">
            <span className="shrink-0 text-[12px] text-secondary-text">Faster</span>
            <input type="range" min={CAROUSEL_SPEED_MIN} max={CAROUSEL_SPEED_MAX} step={5} value={carousel.speedSeconds} aria-label="Carousel speed in seconds per loop" className="min-w-0 flex-1 accent-[var(--primary)]" onChange={(e) => setCarousel({ ...carousel, speedSeconds: carouselSpeed(e.target.value) })} />
            <span className="shrink-0 text-[12px] text-secondary-text">Slower</span>
          </div>
        </Field>
        <label className="flex items-center justify-between gap-4"><span className="text-[14px]">Loop back to the start after the last reel</span><Switch checked={carousel.loop} onCheckedChange={(loop) => setCarousel({ ...carousel, loop })} /></label>
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving !== null || !carousel.heading.trim()} onClick={() => run("home_carousel", carousel, "Carousel saved")}>{saving === "home_carousel" ? "Saving…" : "Save"}</Button>
          <Button variant="outline" disabled={saving !== null} onClick={() => run("home_carousel", null, "Carousel reset")}>Reset to default</Button>
        </div>
      </CollapsibleCard>
      <CollapsibleCard title="Example of the week" className="space-y-4">
        <Field label="Reel"><ReelPick value={ex.reelId} reels={list} client={client} onChange={(reelId) => setEx({ ...ex, reelId })} /></Field>
        <Field label="Title"><Input value={ex.title} maxLength={120} onChange={(e) => setEx({ ...ex, title: e.target.value })} /></Field>
        <Field label="Description"><Textarea value={ex.description} maxLength={400} rows={3} onChange={(e) => setEx({ ...ex, description: e.target.value })} /></Field>
        <Field label="Original photos (up to 3)"><Photos photos={ex.photos} max={3} onChange={(photos) => setEx({ ...ex, photos })} /></Field>
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving !== null || !ex.photos.length} onClick={() => run("example_of_week", { ...ex, photos: strip(ex.photos) }, "Example of the week saved")}>{saving === "example_of_week" ? "Saving…" : "Save"}</Button>
          <Button variant="outline" disabled={saving !== null} onClick={() => run("example_of_week", null, "Example of the week reset")}>Reset to default</Button>
        </div>
      </CollapsibleCard>
      <CollapsibleCard title="Customer quote" className="space-y-4">
        <Field label="The quote"><Textarea value={quote.quote} maxLength={400} rows={3} onChange={(e) => setQuote({ ...quote, quote: e.target.value })} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><Input value={quote.name} maxLength={80} onChange={(e) => setQuote({ ...quote, name: e.target.value })} /></Field>
          <Field label="Role or company"><Input value={quote.role} maxLength={120} onChange={(e) => setQuote({ ...quote, role: e.target.value })} /></Field>
        </div>
        <Field label="Photo or logo">
          <div className="flex items-start gap-3">
            <label className="relative flex size-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-sm bg-control-fill">
              {quote.photo ? <img src={photoSrc(quote.photo)} alt={quote.photo.alt} className="size-full object-cover" /> : <Upload className="size-5 text-secondary-text" strokeWidth={1.7} />}
              <span className="absolute bottom-1 left-1 rounded-lg bg-card/90 px-1.5 py-0.5 text-[11px] font-medium">{quote.photo ? "Replace" : "Add"}</span>
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                const f = e.target.files?.[0]; e.target.value = "";
                if (!f) return;
                try {
                  const up = await uploadPhoto(f);
                  setQuote({ ...quote, photo: { ...up, alt: quote.photo?.alt ?? "" } });
                } catch (err) { toast.error(err instanceof Error ? err.message : "Upload failed"); }
              }} />
            </label>
            {quote.photo && (
              <div className="flex-1 space-y-2">
                <Input placeholder="Describe the image" value={quote.photo.alt} maxLength={200} onChange={(e) => setQuote({ ...quote, photo: { ...quote.photo!, alt: e.target.value } })} />
                <button type="button" className="text-[13px] text-destructive" onClick={() => setQuote({ ...quote, photo: null })}>Remove</button>
              </div>
            )}
          </div>
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button disabled={saving !== null || !quote.quote.trim()} onClick={() => run("home_quote", { ...quote, photo: quote.photo ? { ref: quote.photo.ref, alt: quote.photo.alt } : null }, "Quote saved")}>{saving === "home_quote" ? "Saving…" : "Save"}</Button>
          <Button variant="outline" disabled={saving !== null} onClick={() => run("home_quote", null, "Quote reset")}>Reset to default</Button>
        </div>
      </CollapsibleCard>
    </div>
  );
}
