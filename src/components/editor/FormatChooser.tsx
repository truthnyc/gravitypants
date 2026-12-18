import { useEffect, useState } from "react";
import { Check, Plus } from "lucide-react";
import { AppSectionLabel } from "@/components/app-ui";
import { STUDIO_SHAPES } from "@/components/app-ui/StudioLayout";
import { TemplatePreview, templateFormat } from "@/components/templates/TemplatePreview";
import { useTemplates, type Template } from "@/lib/stillframe/data";
import { EXPORT_SIZES } from "@/lib/stillframe/export-sizes";
import { MAIN_SIZES, sizeIdOf, sizeLabel } from "@/lib/stillframe/main-size";
import type { Format } from "@/lib/stillframe/types";
import { cn } from "@/lib/utils";
import { Chip } from "@/components/app-ui/controls";

/** "Posting to" on the Format step: one platform sets the main size. */
export const FORMAT_PLATFORMS: { name: string; format: Format }[] = [
  { name: "Instagram", format: "4:5" },
  { name: "TikTok", format: "9:16" },
  { name: "YouTube", format: "16:9" },
  { name: "Facebook", format: "4:5" },
  { name: "LinkedIn", format: "4:5" },
  { name: "Website", format: "16:9" },
];

const usesOf = (f: Format) => (EXPORT_SIZES.find((s) => s.id === sizeIdOf(f))?.uses ?? []).slice(0, 3).map((u) => u.label).join(", ");
const ratio = (f: Format) => f.replace(":", " / ");

function Thumb({ format, size = 28 }: { format: Format; size?: number }) {
  const s = MAIN_SIZES.find((x) => x.format === format)!;
  const w = s.width >= s.height ? size : Math.round((size * s.width) / s.height);
  const h = s.height >= s.width ? size : Math.round((size * s.height) / s.width);
  return <span className="block rounded-[2px] bg-ap-blue" style={{ width: w, height: h }} />;
}

/** Templates that match a size, for the Format step row. */
export function useTemplatesFor(format: Format) {
  const { data } = useTemplates();
  return (data ?? []).filter((t) => templateFormat(t) === format);
}

export function FormatChooser({ format, onFormat, template, onTemplate, readOnly }: {
  format: Format;
  onFormat: (f: Format) => void;
  /** Omit onTemplate to hide the template row (an existing ad keeps its template). */
  template?: Template | null;
  onTemplate?: (t: Template | null) => void;
  readOnly?: boolean | undefined;
}) {
  const [platform, setPlatform] = useState<string | null>(null);
  const templates = useTemplatesFor(format);
  // The stage bar can change the size too, so a platform chip only stays lit while it still matches.
  useEffect(() => { setPlatform((p) => (p && FORMAT_PLATFORMS.find((x) => x.name === p)?.format !== format ? null : p)); }, [format]);
  const sizes = STUDIO_SHAPES.map((f) => MAIN_SIZES.find((x) => x.format === f)!);
  return (
    <div className={cn(readOnly && "pointer-events-none opacity-60")}>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[13px] text-ap-body">Posting to</span>
        {FORMAT_PLATFORMS.map((p) => {
          const on = platform === p.name;
          return (
            <Chip key={p.name} data-tip="platform" selected={on} onClick={() => { if (on) setPlatform(null); else { setPlatform(p.name); onFormat(p.format); } }}>{p.name}</Chip>
          );
        })}
      </div>

      <AppSectionLabel className="mb-2.5">Main size</AppSectionLabel>
      <div role="radiogroup" aria-label="Main size" className="flex flex-col gap-2">
        {sizes.map((s) => {
          const on = s.format === format;
          return (
            <button
              key={s.format} type="button" role="radio" aria-checked={on}
              onClick={() => onFormat(s.format)}
              className={cn("flex min-h-[60px] items-center gap-3.5 rounded-[14px] border bg-ap-card px-3.5 py-2.5 text-left outline-hidden focus-visible:shadow-ap-focus", on ? "border-ap-blue bg-ap-soft-blue shadow-[0_0_0_1px_var(--ap-blue)]" : "border-ap-hairline hover:border-ap-muted")}
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-[10px] bg-ap-panel"><Thumb format={s.format} /></span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">
                  {s.name} <span className="studio-mono text-[13px] font-normal text-ap-muted">{s.format}</span>
                </span>
                <span className="block truncate text-[13px] text-ap-muted">
                  <span className="mr-2 text-[12.5px] text-ap-subhead nums">{s.width} × {s.height}</span>{usesOf(s.format)}
                </span>
              </span>
              <span className={cn("grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px]", on ? "border-ap-blue bg-ap-blue text-ap-card" : "border-ap-hairline")}>
                {on && <Check className="size-3.5" strokeWidth={2.5} />}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-[13px] leading-snug text-ap-muted">Your brand kit is set at the top of this panel.</p>

      {onTemplate && (
        <>
          <AppSectionLabel className="mt-6 mb-2.5">Template</AppSectionLabel>
          <div className="flex gap-3 overflow-x-auto pb-1" role="radiogroup" aria-label="Template">
            {[null, ...templates].map((t) => {
              const on = (template?.id ?? null) === (t?.id ?? null);
              return (
                <button key={t?.id ?? "blank"} type="button" role="radio" aria-checked={on} onClick={() => onTemplate(t)} className="w-[96px] shrink-0 text-center text-[13px]">
                  <span className={cn("grid h-[110px] place-items-center overflow-hidden rounded-[12px] border-2 p-2", on ? "border-ap-blue bg-ap-soft-blue" : "border-transparent bg-ap-panel")}>
                    {t ? (
                      <span className="block max-h-full max-w-full overflow-hidden rounded-[3px]" style={{ aspectRatio: ratio(format), height: format === "16:9" || format === "5:4" ? undefined : "100%", width: format === "16:9" || format === "5:4" ? "100%" : undefined }}>
                        <TemplatePreview template={t} playing={false} className="h-full w-full" />
                      </span>
                    ) : (
                      <span className="grid place-items-center rounded-[3px] border-2 border-dashed border-ap-switch-off" style={{ aspectRatio: ratio(format), height: format === "16:9" || format === "5:4" ? undefined : "100%", width: format === "16:9" || format === "5:4" ? "100%" : undefined }}>
                        <Plus className="size-4 text-ap-muted" strokeWidth={1.7} />
                      </span>
                    )}
                  </span>
                  <span className={cn("mt-1.5 block truncate", on && "font-semibold")}>{t?.name ?? "Start blank"}</span>
                </button>
              );
            })}
          </div>
        </>
      )}

    </div>
  );
}
