import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { AppButton } from "@/components/app-ui";
import { useMainSizeChange } from "@/components/app-ui/AdPills";
import { AdMenu, EmptyStrip, FrameStrip, StageBar, StageSizes, StudioBottom, StudioCanvas, StudioKitRow, StudioPanel, StudioShell } from "@/components/app-ui/StudioLayout";
import { useBrandKits, useCreateAdFromFormat, useTemplateName, type EditorDoc, type Template } from "@/lib/stillframe/data";
import { MAIN_SIZES, sizeLabel } from "@/lib/stillframe/main-size";
import type { Format } from "@/lib/stillframe/types";
import { FormatChooser } from "./FormatChooser";
import { FromLink } from "./FromLink";
import { useAutosave, useEditorDoc, useRenderAssets } from "./use-editor";
import { useReelPlayer } from "./ReelPreview";
import { useKitApplication } from "./use-kit-application";

const TITLE = "What are you making?";
const LEAD = "Pick your main size. You design in it, and you can change it any time.";
const hint = (f: Format) => `Templates are filtered to ${sizeLabel(f)}.`;

function FormatStage({ format, onFormat, templateName }: { format: Format; onFormat: (f: Format) => void; templateName: string }) {
  const s = MAIN_SIZES.find((x) => x.format === format)!;
  return (
    <>
      <StageBar label="Main size"><StageSizes tip="mainSize" label="Main size" value={format} onChange={onFormat} /></StageBar>
      <StudioCanvas ratio={s.width / s.height} label={`${format} · ${s.width} × ${s.height}`}>
        <div className="grid h-full w-full place-items-center rounded-[6px] border-2 border-dashed border-ap-switch-off bg-ap-card text-[13px] text-ap-muted">{templateName}</div>
      </StudioCanvas>
    </>
  );
}

const formatBottom = (
  <StudioBottom disabled legend="No frames yet"><EmptyStrip /></StudioBottom>
);

/** Format step for a new reel (no ad exists yet): Next creates it and opens Photos. */
export function NewAdFormatStep() {
  const navigate = useNavigate();
  const create = useCreateAdFromFormat();
  const { data: kits } = useBrandKits();
  const [format, setFormat] = useState<Format>("4:5");
  const [template, setTemplate] = useState<Template | null>(null);
  const [kitId, setKitId] = useState<string | null | undefined>(undefined);
  useEffect(() => { if (kitId === undefined && kits) setKitId(kits.find((k) => k.is_default)?.id ?? null); }, [kits, kitId]);
  const changeFormat = (f: Format) => { setFormat(f); if (template && f !== format) setTemplate(null); };
  const next = async () => {
    try {
      const id = await create.mutateAsync({ format, template, kitId: kitId ?? null });
      navigate({ to: "/app/ad/$id/photos", params: { id } });
    } catch {
      toast.error("Couldn't start your reel. Try again.");
    }
  };
  return (
    <StudioShell
      adId="" step="format" title={{ name: "New reel" }}
      kit={<StudioKitRow kits={kits} kitId={kitId ?? null} onKit={setKitId} />}
      next={<AppButton disabled={create.isPending} onClick={() => void next()}>{create.isPending ? "Starting…" : <>Next: Photos <ChevronRight className="size-4" strokeWidth={1.7} /></>}</AppButton>}
      panel={
        <StudioPanel step="format" title={TITLE} description={LEAD} footer={hint(format)}>
          <FromLink format={format} kitId={kitId ?? null} />
          <FormatChooser format={format} onFormat={changeFormat} template={template} onTemplate={setTemplate} />
        </StudioPanel>
      }
      stage={<FormatStage format={format} onFormat={changeFormat} templateName={template?.name ?? "Start blank"} />}
      bottom={formatBottom}
    />
  );
}

/** Format step for an existing ad: changing the size re-fits the layout. */
export function FormatStep({ initial, readOnly = false }: { initial: EditorDoc; readOnly?: boolean }) {
  const { doc, apply, undo } = useEditorDoc(initial);
  const { data: kits } = useBrandKits();
  const applyKit = useKitApplication(doc, kits, apply, undo, readOnly);
  const status = useAutosave(doc, !readOnly);
  const set = (next: EditorDoc) => apply(() => next);
  const change = useMainSizeChange(doc, set);
  const templateName = useTemplateName(doc.project.template_id);
  const main = doc.project.primary_format;
  const kit = (id: string | null) => applyKit(kits?.find((k) => k.id === id) ?? null);
  // An existing reel shows its own frames here, never the blank "Start blank" placeholder.
  const player = useReelPlayer(doc);
  const { images, version } = useRenderAssets(doc, player.brand);
  const px = MAIN_SIZES.find((x) => x.format === main)!;
  return (
    <StudioShell
      adId={doc.project.id}
      step="format"
      title={{ name: doc.project.name, onRename: (name) => apply((d) => ({ ...d, project: { ...d.project, name } })), status: readOnly ? undefined : status, readOnly }}
      menu={<AdMenu doc={doc} readOnly={readOnly} />}
      kit={<StudioKitRow kits={kits} kitId={doc.project.brand_kit_id ?? null} onKit={kit} disabled={readOnly} />}
      next={<AppButton asChild><Link to="/app/ad/$id/photos" params={{ id: doc.project.id }}>Next: Photos <ChevronRight className="size-4" strokeWidth={1.7} /></Link></AppButton>}
      panel={
        <StudioPanel step="format" title={TITLE} description={LEAD} footer={hint(main)}>
          <FormatChooser format={main} onFormat={change} readOnly={readOnly} />
        </StudioPanel>
      }
      stage={<>
        <StageBar label="Main size"><StageSizes tip="mainSize" label="Main size" value={main} onChange={change} disabled={readOnly} />{templateName && <span className="ml-2 text-[13px] text-ap-muted">{templateName}</span>}</StageBar>
        <StudioCanvas ratio={px.width / px.height} label={`${main} · ${px.width} × ${px.height}`}>
          <div className="grid h-full w-full place-items-center">{player.preview}</div>
        </StudioCanvas>
      </>}
      bottom={
        <StudioBottom playing={player.playing} onTogglePlay={player.toggle} time={player.time} total={player.total} disabled={!doc.frames.length}
          frames={doc.frames.length} onStart={() => player.seek(0)} onPrev={() => player.seek(player.frameIndex - 1)} onNext={() => player.seek(player.frameIndex + 1)} keys>
          <FrameStrip doc={doc} format={main} images={images} version={version} current={player.frameIndex} time={player.time} endSeconds={player.endSeconds} onSelect={player.seek} />
        </StudioBottom>
      }
    />
  );
}
