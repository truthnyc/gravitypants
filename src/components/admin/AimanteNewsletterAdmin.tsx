import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CollapsibleCard } from "@/components/admin/CollapsibleCard";
import { Card } from "@/components/admin/AdminShell";
import {
  getAimanteNewsletterAdmin,
  saveAimanteNewsletterPopup,
  type AimanteNewsletterReel,
} from "@/lib/site/aimante-newsletter.functions";
import {
  DEFAULT_AIMANTE_NEWSLETTER,
  aimanteReelAspect,
  type AimanteNewsletterContent,
} from "@/lib/site/aimante-newsletter";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium text-secondary-text">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: (enabled: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-sm border border-border bg-card px-4 py-3">
      <span>
        <span className="block text-[14px] font-medium">Show the Aimanté pop-up</span>
        <span className="block text-[13px] text-secondary-text">
          Once per visitor, after ten seconds and a scroll or desktop exit intent.
        </span>
      </span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-4 accent-primary"
      />
    </label>
  );
}

function Preview({
  content,
  reel,
}: {
  content: AimanteNewsletterContent;
  reel: AimanteNewsletterReel | null;
}) {
  return (
    <div className="overflow-x-auto rounded-sm border border-border bg-control-fill/40 p-4">
      <div className="mx-auto grid min-w-[300px] max-w-[660px] overflow-hidden rounded-[12px] bg-ap-card font-ap shadow-popover md:grid-cols-[minmax(0,1fr)_290px]">
        <div className="px-6 py-8 md:px-8">
          <p className="text-[12px] font-semibold text-ap-blue">{content.eyebrow}</p>
          <p className="mt-3 whitespace-nowrap text-[clamp(22px,4vw,30px)] font-semibold tracking-[-0.035em] text-ap-ink">
            {content.line1} <span className="text-ap-subhead">{content.line2}</span>
          </p>
          <p className="mt-4 max-w-[340px] text-[14px] leading-[1.55] text-ap-body">
            {content.description}
          </p>
          <div className="mt-6 flex h-11 items-center rounded-[8px] border border-ap-hairline px-4 text-[13px] text-ap-subhead">
            you@email.com
          </div>
          <div className="mt-3 flex h-11 items-center justify-center rounded-[8px] bg-ap-blue px-4 text-[13px] font-semibold text-ap-card">
            {content.buttonLabel}
          </div>
          <p className="mt-3 text-center text-[11px] text-ap-muted">{content.note}</p>
        </div>
        {reel && (
          <div className="hidden flex-col justify-center bg-ap-panel p-6 md:flex">
            <div
              className="overflow-hidden rounded-[8px] bg-ap-media"
              style={{ aspectRatio: aimanteReelAspect(reel.format) }}
            >
              <video
                src={reel.video}
                poster={reel.poster ?? undefined}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="size-full object-cover"
              />
            </div>
            <p className="mt-3 text-center text-[12px] text-ap-body">
              Featured this week ·{" "}
              <span className="font-semibold text-ap-ink">{reel.brandName}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function AimanteNewsletterAdmin() {
  const qc = useQueryClient();
  const load = useServerFn(getAimanteNewsletterAdmin);
  const save = useServerFn(saveAimanteNewsletterPopup);
  const saved = useQuery({
    queryKey: ["admin", "aimante-newsletter-popup"],
    queryFn: () => load(),
  });
  const [content, setContent] = useState<AimanteNewsletterContent>(DEFAULT_AIMANTE_NEWSLETTER);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (saved.data) setContent(saved.data.content);
  }, [saved.data]);

  const update = (key: keyof AimanteNewsletterContent) => (event: { target: { value: string } }) =>
    setContent({ ...content, [key]: event.target.value });
  const selected =
    content.reelId && content.reelKind ? `${content.reelKind}:${content.reelId}` : "";

  async function run(value: AimanteNewsletterContent | null, message: string) {
    setSaving(true);
    try {
      await save({ data: { value } });
      toast.success(message);
      await qc.invalidateQueries({ queryKey: ["admin", "aimante-newsletter-popup"] });
      await qc.invalidateQueries({ queryKey: ["aimante", "newsletter-popup"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save");
    } finally {
      setSaving(false);
    }
  }

  if (saved.isLoading) return <p className="text-[14px] text-secondary-text">Loading…</p>;
  return (
    <div className="space-y-6">
      {!saved.data?.configured && (
        <Card className="border-warning-text/20 bg-warning-soft">
          <p className="text-[14px] font-medium text-foreground">
            The separate Aimanté subscriber list isn’t connected yet.
          </p>
          <p className="mt-1 text-[13px] text-secondary-text">
            You can prepare the copy now. The pop-up can be turned on after the list is configured.
          </p>
        </Card>
      )}
      <CollapsibleCard
        title="Preview"
        sub="Desktop shows the selected reel; phones use a text-only bottom sheet."
      >
        <Preview content={content} reel={saved.data?.reel ?? null} />
      </CollapsibleCard>
      <CollapsibleCard title="Behaviour">
        <Toggle
          checked={content.enabled}
          onChange={(enabled) => setContent({ ...content, enabled })}
        />
      </CollapsibleCard>
      <CollapsibleCard title="Words" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Small blue label">
            <Input value={content.eyebrow} maxLength={40} onChange={update("eyebrow")} />
          </Field>
          <Field label="Button">
            <Input value={content.buttonLabel} maxLength={60} onChange={update("buttonLabel")} />
          </Field>
          <Field label="Headline, black part">
            <Input value={content.line1} maxLength={60} onChange={update("line1")} />
          </Field>
          <Field label="Headline, grey part">
            <Input value={content.line2} maxLength={60} onChange={update("line2")} />
          </Field>
          <Field label="Small print">
            <Input value={content.note} maxLength={120} onChange={update("note")} />
          </Field>
          <Field label="Success heading">
            <Input value={content.successTitle} maxLength={60} onChange={update("successTitle")} />
          </Field>
        </div>
        <Field label="Paragraph">
          <Textarea
            value={content.description}
            maxLength={300}
            rows={3}
            onChange={update("description")}
          />
        </Field>
        <Field label="Success message">
          <Textarea
            value={content.successDescription}
            maxLength={240}
            rows={2}
            onChange={update("successDescription")}
          />
        </Field>
      </CollapsibleCard>
      <CollapsibleCard title="Featured reel" className="space-y-3">
        <Field label="Reel beside the signup form">
          <select
            value={selected}
            onChange={(event) => {
              const [kind, id] = event.target.value.split(":");
              setContent({
                ...content,
                reelKind: kind === "site" || kind === "directory" ? kind : null,
                reelId: id || null,
              });
            }}
            className="h-10 w-full rounded-sm border border-input bg-card px-3 text-[14px]"
          >
            <option value="">First reel from Featured this week (automatic)</option>
            {(saved.data?.reels ?? []).map((reel) => (
              <option key={`${reel.kind}:${reel.id}`} value={`${reel.kind}:${reel.id}`}>
                {reel.brandName} — {reel.title} ({reel.format.replace("x", ":")})
              </option>
            ))}
          </select>
        </Field>
        <p className="text-[12px] text-secondary-text">
          Only public reels appear here. Playback uses the same private, signed media links as the
          Directory.
        </p>
      </CollapsibleCard>
      <div className="flex flex-wrap gap-2">
        <Button disabled={saving} onClick={() => run(content, "Aimanté pop-up saved")}>
          {saving ? "Saving…" : "Save Aimanté pop-up"}
        </Button>
        <Button
          variant="outline"
          disabled={saving}
          onClick={() => run(null, "Aimanté pop-up reset to default")}
        >
          Reset to default
        </Button>
      </div>
    </div>
  );
}
