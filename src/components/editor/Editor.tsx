import { frameBrandMarkers, resetFrameToBrand } from "@/lib/stillframe/kit-compliance";
import { placeholderIssues } from "@/lib/stillframe/placeholder-text";
import { PlaceholderBlockNotice } from "@/components/reel/PlaceholderBlockNotice";
import { photoScale, RESET_FRAMING } from "@/lib/stillframe/framing";
import { useKitLogoInDoc } from "@/lib/stillframe/apply-kit";
import { useKitApplication } from "./use-kit-application";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Copy, Plus } from "lucide-react";
import { EditPanel, type PanelPhoto } from "./EditPanel";
import { PANEL_KEY, frameRange, initialPanelOpen, type PanelSection, type PanelTarget } from "./edit-panel";
import { formatSeconds } from "@/lib/stillframe/types";
import { Chip, PillSwitch } from "@/components/app-ui/controls";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Link } from "@tanstack/react-router";
import { AppButton } from "@/components/app-ui";
import { useMainSizeChange } from "@/components/app-ui/AdPills";
import { EditToolbar } from "./EditToolbar";
import { EditDrawer, EditRail, useCompactEditor, type RailKey } from "./EditWorkspace";
import { FORMAT_SIZE } from "@/render/formats";
import { useTipContext } from "@/components/app-ui/tips";
import { AdMenu, TimelineTool, StudioBottom, StudioCanvas, StudioKitRow, StudioShell } from "@/components/app-ui/StudioLayout";
import { effectiveKit, framePayloadFromPhoto, useBrandKit, useBrandKits, useSaveBrandKit, useTemplateName, useIsPlatformAdmin, type EditorDoc } from "@/lib/stillframe/data";
import { ACCEPTED_IMAGE_TYPES, uploadMedia } from "@/lib/stillframe/media";
import { POPULAR, recentFonts, registerCustomFonts } from "@/lib/stillframe/fonts";
import {
  FORMAT_RATIO,
  PACE_SECONDS,
  type Format,
  type Frame,
  type LogoSettings,
  type Pace,
  type PhotoSettings,
  type TextSettings,
  type TransitionSettings,
} from "@/lib/stillframe/types";
import { ALL_FORMATS } from "@/render/formats";
import { DEFAULT_FONT, END_CARD_SECONDS, endCardOf, frameIndexAt, restTime, videoDuration, type Anchor, type BrandStyle } from "@/render/renderFrame";
import { AddFrameMenu, FrameRail } from "./FrameRail";
import { ANIMATIONS, Inspector, TimingPanel, TransitionPanel, photoAllPatch, type InspectorActions } from "./Inspector";
import { Stage } from "./Stage";
import { useAutosave, useEditorDoc, useRenderAssets, type ElementKey } from "./use-editor";
import { cn } from "@/lib/utils";
import { changeFrameLength } from "./frame-timing";
import { frameStarts, transitionDuration } from "@/render/renderFrame";
import { checkFit, type FitIssue } from "./fit-check";
import { canUseDraftReel } from "@/lib/stillframe/draft-reel-flag";
import { DraftReelButton, DraftReelDialog, DraftReelOffer, reelHasNoOwnText } from "./DraftReel";
import { applyDraftToDoc } from "@/lib/stillframe/draft-reel";
import { setFrameText, rawTextAt } from "@/lib/stillframe/frame-text";
import { styleNewText } from "@/lib/stillframe/kit-style";
import { formatMode, frameForFormat, patchPhotoForFormat, patchTextForFormat, patchLogoForFormat, patchFrameVisual } from "@/lib/stillframe/format-settings";
import { customizeFormat, resetFormatToAuto } from "@/lib/stillframe/main-size";
import { resolveDoc } from "@/render/renderFrame";

const NEW_HEADLINE: TextSettings = {
  text: "",
  font_family: DEFAULT_FONT,
  font_weight: 700,
  size_px: 108,
  color: "#FFFFFF",
  animation: "rise",
  position: "center",
  same_on_all: true,
};
const NEW_SUBLINE: TextSettings = {
  text: "",
  font_family: DEFAULT_FONT,
  font_weight: 500,
  size_px: 48,
  color: "#FFFFFF",
  animation: "fade",
  position: "bottom-center",
  same_on_all: true,
  keep_under_headline: true,
};
const STYLE_KEYS = [
  "font_family",
  "font_weight",
  "size_px",
  "color",
  "animation",
  "position",
  "keep_under_headline",
  "above_headline",
  "letter_spacing",
  "line_height",
  "align",
  "all_caps",
  "mode",
  "image_path",
  "image_size_pct",
] as const;
type FrameStyle = Pick<Frame, "transition_in"> & {
  photo: Pick<
    PhotoSettings,
    | "fit"
    | "movement"
    | "movement_intensity"
    | "zoom_start"
    | "zoom_end"
    | "pan_x"
    | "pan_y"
    | "brightness"
    | "background_color"
  >;
  headline: Partial<TextSettings> | null;
  subline: Partial<TextSettings> | null;
};
const pickStyle = (t: TextSettings | null) =>
  t ? (Object.fromEntries(STYLE_KEYS.filter((k) => t[k] !== undefined).map((k) => [k, t[k]])) as Partial<TextSettings>) : null;

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return Boolean(el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable || el.getAttribute("role") === "combobox"));
}

const PREVIEW_SHAPES: Format[] = ["9:16", "4:5", "1:1", "5:4", "16:9"];

const DRAWER_KEY = "gp.editDrawer";

export function Editor({ initial, readOnly = false, banner, exportDisabled = false, focus }: { initial: EditorDoc; readOnly?: boolean; banner?: import("react").ReactNode; exportDisabled?: boolean; focus?: { frame?: number | undefined; panel?: "headline" | "subline" | "logo" | undefined; format?: Format | undefined } | undefined }) {
  const { doc, apply, undo, redo, canUndo, canRedo } = useEditorDoc(initial);
  const compact = useCompactEditor();
  const [drawerOpen, setDrawerOpenRaw] = useState(true);
  // Open/closed is remembered per browser on wide screens; the phone sheet starts closed.
  useEffect(() => {
    if (compact) { setDrawerOpenRaw(false); return; }
    try { setDrawerOpenRaw(initialPanelOpen(localStorage.getItem(PANEL_KEY), window.innerWidth, localStorage.getItem(DRAWER_KEY))); } catch { setDrawerOpenRaw(window.innerWidth >= 1280); }
  }, [compact]);
  const setDrawerOpen = useCallback((v: boolean | ((o: boolean) => boolean)) => {
    setDrawerOpenRaw((o) => {
      const n = typeof v === "function" ? v(o) : v;
      if (!window.matchMedia("(max-width: 999px)").matches) { try { localStorage.setItem(PANEL_KEY, n ? "open" : "collapsed"); } catch { /* ignore */ } }
      return n;
    });
  }, []);
  /** "background" and "none" are drawer-only selections the preview doesn't highlight. */
  const [override, setOverride] = useState<"background" | "none" | null>(null);
  /** Bumped to open the left panel at a section (or the Photos tab). */
  const [reveal, setReveal] = useState<{ key: PanelTarget; n: number } | null>(null);
  const revealAt = useCallback((key: PanelTarget) => setReveal((r) => ({ key, n: (r?.n ?? 0) + 1 })), []);
  const [photoScope, setPhotoScope] = useState<"frame" | "all">("frame");
  const status = useAutosave(doc, !readOnly);

  const [frameIndex, setFrameIndex] = useState(0);
  const [selected, setSelected] = useState<ElementKey>("headline");
  // Preview shape; 4:5 is a real format with its own layout rules.
  // previewSize is temporary; the main size lives on the reel.
  const [previewSize, setFormat] = useState<Format | null>(null);
  const [safeZones, setSafeZones] = useState(true);
  const [grid, setGrid] = useState(false);
  useEffect(() => { try { setGrid(localStorage.getItem("gp-editor-grid") === "1"); } catch { /* storage unavailable */ } }, []);
  const toggleGrid = () => setGrid((v) => { const n = !v; try { localStorage.setItem("gp-editor-grid", n ? "1" : "0"); } catch { /* ignore */ } return n; });
  const format = previewSize ?? doc.project.primary_format;
  const [time, setTime] = useState(() => restTime(initial.frames, 0));
  const [playing, setPlaying] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [fontPreview, setFontPreview] = useState<{ el: "headline" | "subline"; family: string; weight: number } | null>(null);
  const [keyframe, setKeyframe] = useState<"start" | "end" | null>(null);
  const keyDrag = useRef<{ key: string; pan0: number; x0: number } | null>(null);
  const keyZoom = useRef<{ key: string; z0: number } | null>(null);
  const [styleClip, setStyleClip] = useState<FrameStyle | null>(null);
  const [sameLength, setSameLength] = useState(false);
  const [sameTransition, setSameTransition] = useState(false);
  // "Same for all frames" switches are remembered per ad.
  const sameKey = `sf-same:${initial.project.id}`;
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(sameKey) ?? "{}");
      if (v.length) setSameLength(true);
      if (v.transition) setSameTransition(true);
    } catch { /* ignore */ }
  }, [sameKey]);
  useEffect(() => {
    try { localStorage.setItem(sameKey, JSON.stringify({ length: sameLength, transition: sameTransition })); } catch { /* ignore */ }
  }, [sameKey, sameLength, sameTransition]);
  const replaceRef = useRef<HTMLInputElement>(null);
  const replaceAt = useRef(0);
  const replaceFormat = useRef<Format>(format);
  const { data: settings } = useBrandKit();
  const { data: kits } = useBrandKits();
  const saveKit = useSaveBrandKit();
  const templateName = useTemplateName(initial.project.template_id);
  const named = kits?.find((k) => k.id === doc.project.brand_kit_id) ?? null;
  const kit = useMemo(() => (settings ? effectiveKit(settings, named) : settings), [settings, named]);

  const complianceKit = useMemo(() => named ? { ...named, default_logo_positions: kit?.default_logo_positions ?? {}, ...(kit ? { logo_size_pct: kit.logo_size_pct } : {}) } : null, [named, kit]);
  const applyKit = useKitApplication(doc, kits, apply, undo, readOnly);
  const brand = useMemo<BrandStyle>(
    () => ({ color: kit?.colors[0] ?? null, font: kit?.body_font ?? null, endCard: kit?.end_card ?? null }),
    [kit?.colors, kit?.body_font, kit?.end_card],
  );
  const { images, version } = useRenderAssets(doc, brand);
  const changeMain = useMainSizeChange(doc, (next) => { setFormat(null); apply(() => next); }, images);
  const endSeconds = endCardOf(doc.project, brand).enabled ? END_CARD_SECONDS : 0;

  useEffect(() => {
    if (kit?.custom_fonts.length) void registerCustomFonts(kit.custom_fonts);
  }, [kit?.custom_fonts]);

  const [cycleFonts, setCycleFonts] = useState<string[]>([]);
  const kitFontKey = [named?.headline_font, named?.subline_font, kit?.headline_font, kit?.body_font, ...(kit?.custom_fonts ?? []).map((f) => f.family)].filter(Boolean).join("|");
  useEffect(() => { setCycleFonts([...new Set([...kitFontKey.split("|").filter(Boolean), ...recentFonts(), ...POPULAR])]); }, [kitFontKey]);
  const frames = doc.frames;
  const idx = Math.min(frameIndex, Math.max(0, frames.length - 1));
  const sourceFrame = frames[idx];
  // What this size shows: Auto sizes are adapted from the main size by the same resolver as the preview.
  const displayDoc = useMemo(() => {
    const r = resolveDoc(doc, format, images);
    return { project: r.project, frames: r.frames };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, format, images, version]);
  const frame = sourceFrame ? displayDoc.frames[idx] : undefined;
  // Font picker hover shows the font on the preview without touching the saved ad.
  const stageDoc = useMemo(() => {
    if (!fontPreview || !frame?.[fontPreview.el]) return doc;
    const patch = { font_family: fontPreview.family, font_weight: fontPreview.weight };
    return { ...doc, frames: doc.frames.map((f, j) => (j === idx ? patchTextForFormat(f, format, fontPreview.el, patch) : f)) };
  }, [doc, fontPreview, idx, frame, format]);

  // Older ads with a single logo: file it as the light or dark version by its brightness.
  const migratedLogo = useRef(false);
  useEffect(() => {
    const lg = doc.project.logo;
    if (migratedLogo.current || !lg.path || lg.light_path || lg.dark_path) return;
    const img = images.get(lg.path);
    if (!img?.naturalWidth) return;
    migratedLogo.current = true;
    void import("@/lib/stillframe/logo-file").then(({ isLightArtwork }) => {
      try {
        const c = document.createElement("canvas");
        c.width = Math.min(200, img.naturalWidth);
        c.height = Math.max(1, Math.round((c.width * img.naturalHeight) / img.naturalWidth));
        const ctx = c.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, c.width, c.height);
        const light = isLightArtwork(ctx.getImageData(0, 0, c.width, c.height).data);
        const p = lg.path ?? null; updateLogo(light ? { light_path: p } : { dark_path: p });
      } catch { /* cross-origin image: leave as is */ }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [images, version, doc.project.logo.path]);

  // Fit warnings: lay every frame out at each size (debounced, and again when fonts finish loading).
  const [fitIssues, setFitIssues] = useState<FitIssue[]>([]);
  const [draftOpen, setDraftOpen] = useState(false);
  const canDraft = canUseDraftReel(useIsPlatformAdmin().data === true);
  const [fontsTick, setFontsTick] = useState(0);
  useEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const bump = () => setFontsTick((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setFitIssues(checkFit(doc, images)), 150);
    return () => clearTimeout(t);
  }, [doc, images, version, fontsTick]);
  const total = videoDuration(doc.project, frames, brand);

  const selectFrame = useCallback(
    (i: number) => {
      const n = Math.max(0, Math.min(frames.length - 1, i));
      setPlaying(false);
      setFrameIndex(n);
      setTime(restTime(frames, n));
    },
    [frames],
  );

  useEffect(() => {
    if (!focus?.frame) return;
    selectFrame(focus.frame - 1);
    setSelected(focus.panel ?? "headline");
    setOverride(null);
    setFormat(focus.format ?? null);
    setDrawerOpen(true);
    revealAt(focus.panel ?? "headline");
    // Follow the requested photo/panel once the compact drawer initialization has settled.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.frame, focus?.panel, focus?.format, compact]);

  // keep the still preview on the selected frame when its timing changes
  useEffect(() => {
    if (!playing) setTime((t) => (frameIndexAt(frames, t) === idx ? t : restTime(frames, idx)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frames]);

  /* ---------------- playback */
  const raf = useRef(0);
  const previewStop = useRef<number | null>(null);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      let stop = false;
      setTime((t) => {
        const next = t + dt;
        const end = previewStop.current ?? total;
        if (next >= end) {
          stop = true;
          previewStop.current = null;
          return end;
        }
        return next;
      });
      if (stop) {
        setPlaying(false);
        return;
      }
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, total]);

  useEffect(() => {
    if (playing) setFrameIndex(frameIndexAt(frames, time));
  }, [playing, time, frames]);

  const togglePlay = useCallback(() => {
    previewStop.current = null;
    setPlaying((p) => {
      if (!p && time >= total - 0.05) setTime(0);
      return !p;
    });
  }, [time, total]);

  const playVideo = () => {
    if (playing) {
      setPlaying(false);
      setTime(restTime(frames, idx));
      return;
    }
    setTime(0);
    setPlaying(true);
  };

  /* ---------------- edits */
  const mode = formatMode(doc.project, format);
  const toastedFor = useRef<string | null>(null);
  const resetToAuto = (f: Format) => {
    toastedFor.current = null;
    apply((d) => resetFormatToAuto(d, f));
    toast(`${f} adapts automatically again.`);
  };
  /** Visual edits for the previewed size: an Auto size is customized first (snapshot), then edited. */
  const applyV = (fn: (d: EditorDoc) => EditorDoc, key?: string) => {
    const f = format;
    const wasAuto = formatMode(doc.project, f) === "auto";
    apply((d) => fn(formatMode(d.project, f) === "auto" ? customizeFormat(d, f, images) : d), key);
    if (wasAuto && toastedFor.current !== f) {
      toastedFor.current = f;
      toast(`${f} is now customized. Changes to ${doc.project.primary_format} won't move it.`, {
        duration: 6000,
        action: { label: "Reset to auto", onClick: () => resetToAuto(f) },
      });
    }
  };
  const updateFrameV = (i: number, fn: (f: Frame) => Frame, key?: string) =>
    applyV((d) => ({ ...d, frames: d.frames.map((f, j) => (j === i ? fn(f) : f)) }), key);
  const updateFrame = useCallback(
    (i: number, fn: (f: Frame) => Frame, key?: string) =>
      apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j === i ? fn(f) : f)) }), key),
    [apply],
  );

  const updateText = (el: "headline" | "subline", patch: Partial<TextSettings>, key?: string) => {
    const base = el === "headline" ? NEW_HEADLINE : NEW_SUBLINE;
    applyV((d) => styleNewText(d, ((d: EditorDoc): EditorDoc => {
      const target = d.frames[idx];
      if (!target) return d;
      const effective = frameForFormat(target, format);
      const current = { ...base, ...(effective[el] ?? {}), ...patch };
      const shareStyle = current.same_on_all;
      const style = Object.fromEntries(STYLE_KEYS.map((k) => [k, current[k]]));
      return {
        ...d,
        frames: d.frames.map((f, j) => {
          if (j === idx) {
            // Keep the previous words in place so the shared writer can see which sizes were following them.
            const prevText = rawTextAt(f, format, el);
            const styled = { ...current, animation: patch.animation ?? f[el]?.animation ?? base.animation ?? "none" };
            const next = patchTextForFormat(f, format, el, patch.text !== undefined ? { ...styled, text: prevText ?? styled.text ?? "" } : styled);
            // Words go through the shared writer so the base and every size sharing them stay identical.
            return patch.text !== undefined ? setFrameText(next, d.project.primary_format, format, el, patch.text ?? "", d.project.formats) : next;
          }
          if (shareStyle) {
            // Visual style shares within this size; only an explicit animation edit crosses sizes.
            const { animation: _animation, ...visualStyle } = style;
            return patchTextForFormat(f, format, el, { ...visualStyle, same_on_all: true, ...(patch.animation !== undefined ? { animation: patch.animation } : {}) });
          }
          return f;
        }),
      };
    })(d), named), key ? `${key}:${format}` : undefined);
  };
  // Drop this frame's own style: take the shared style from a frame that still uses it.
  const matchTextIn = (d: EditorDoc, el: "headline" | "subline"): EditorDoc => {
      const target = d.frames[idx];
      if (!target) return d;
      const donor = d.frames.find((f, j) => j !== idx && f[el] && f[el]?.same_on_all !== false);
      const ds = donor ? frameForFormat(donor, format)[el] : null;
      const style = ds ? Object.fromEntries(STYLE_KEYS.filter((k) => ds[k] !== undefined).map((k) => [k, ds[k]])) : {};
      const cur = frameForFormat(target, format)[el] ?? {};
      return { ...d, frames: d.frames.map((f, j) => (j === idx ? patchTextForFormat(f, format, el, { ...cur, ...style, same_on_all: true }) : f)) };
  };
  const matchText = (el: "headline" | "subline") => applyV((d) => matchTextIn(d, el));
  const updateHeadline = (patch: Partial<TextSettings>, key?: string) => updateText("headline", patch, key);
  const updateLogo = (patch: Partial<LogoSettings>, key?: string) =>
    applyV((d) => ({ ...d, project: patchLogoForFormat(d.project, format, patch) }), key ? `${key}:${format}` : undefined);
  const updatePhoto = (patch: Partial<PhotoSettings>, key?: string) =>
    updateFrameV(idx, (f) => patchPhotoForFormat(f, format, patch), key ? `${key}:${format}` : undefined);

  const sizeOf = (el: "headline" | "subline" | "logo") =>
    el === "logo" ? (displayDoc.project.logo.size_pct ?? 16) : (frame?.[el]?.size_px ?? (el === "headline" ? 108 : 48));
  const resizeEl = (el: "headline" | "subline" | "logo", v: number, key?: string) => {
    if (el === "logo") return updateLogo({ size_pct: Math.round(Math.min(100, Math.max(5, v))) }, key);
    updateText(el, { size_px: Math.round(Math.min(240, Math.max(24, v))) }, key);
  };

  const setText = (el: "headline" | "subline", text: string) => {
    if (el === "headline") return updateHeadline({ text });
    updateText("subline", { text });
  };

  const moveElement = (el: "headline" | "subline" | "logo", anchor: Anchor) => {
    if (el === "headline") return updateHeadline({ position: anchor });
    if (el === "subline")
      return updateText("subline", { position: anchor, keep_under_headline: false });
    applyV((d) => ({
      ...d,
      project: {
        ...d.project,
        logo: d.project.logo.frame_positions?.[frame?.id ?? ""]?.[format] && frame ? { ...d.project.logo, frame_positions: { ...d.project.logo.frame_positions, [frame.id]: { ...d.project.logo.frame_positions?.[frame.id], [format]: anchor } } } : { ...d.project.logo, positions: { ...d.project.logo.positions, [format]: anchor as never } },
      },
    }));
  };

  const setDuration = (i: number, seconds: number, key?: string) =>
    apply((d) => ({ ...d, frames: changeFrameLength(d.frames, i, seconds, sameLength) }), key ?? `duration-${i}`);

  const playFrame = (i = idx) => {
    const target = frames[i];
    if (!target) return;
    const start = frameStarts(frames)[i] ?? 0;
    previewStop.current = start + target.duration_sec - 0.02;
    setTime(start);
    setFrameIndex(i);
    setPlaying(true);
  };

  // While Custom movement is edited, park the preview on the chosen keyframe.
  useEffect(() => {
    if (!keyframe || !frame) return;
    if (frame.photo?.movement !== "custom" || selected !== "photo") { setKeyframe(null); return; }
    const start = frameStarts(frames)[idx] ?? 0;
    const lead = idx > 0 ? Math.min(transitionDuration(frame.transition_in), frame.duration_sec / 2) : 0;
    setPlaying(false);
    setTime(keyframe === "start" ? start + lead + 0.01 : start + frame.duration_sec - 0.02);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyframe, idx, selected, frame?.photo?.movement]);

  const onStageFocus = (patch: { offset?: { x: number; y: number }; scale?: number }, key: string) => {
    if (!keyframe || !frame) {
      return updatePhoto(patch.scale !== undefined ? { scale: patch.scale } : patch.offset ? { offset_x: patch.offset.x, offset_y: patch.offset.y } : {}, key);
    }
    const p = frame.photo ?? {};
    if (patch.scale !== undefined) {
      const cur = keyframe === "start" ? (p.zoom_start ?? 1) : (p.zoom_end ?? 1);
      // Stage sends the burst's running total; anchor to the zoom at burst start.
      const zKey = `${key}:${keyframe}`;
      if (keyZoom.current?.key !== zKey) keyZoom.current = { key: zKey, z0: cur };
      const delta = (patch.scale - photoScale(p)) / 100;
      const z = Math.min(1.5, Math.max(1, keyZoom.current.z0 + delta));
      return updatePhoto(keyframe === "start" ? { zoom_start: z } : { zoom_end: z }, `kf-zoom-${keyframe}`);
    }
    if (patch.offset) {
      if (keyDrag.current?.key !== key) keyDrag.current = { key, pan0: Number(p.pan_x ?? 0), x0: patch.offset.x };
      const d = (keyDrag.current.x0 - patch.offset.x) / 100;
      const px = keyDrag.current.pan0 + (keyframe === "start" ? -1 : 1) * d * 20;
      updatePhoto({ pan_x: Math.max(-1, Math.min(1, px)) }, key);
    }
  };

  const playTransition = (i: number, patch: Partial<TransitionSettings>) => {
    const target = frames[i];
    if (!target || i === 0) return;
    const transition = { ...target.transition_in, ...patch };
    const start = frameStarts(frames)[i] ?? 0;
    const duration = Math.min(transitionDuration(transition), frames[i - 1]?.duration_sec ?? 0, target.duration_sec);
    previewStop.current = start + Math.min(0.25, target.duration_sec / 2);
    setTime(Math.max(0, start - Math.max(0.1, duration)));
    setFrameIndex(i);
    setPlaying(true);
  };

  const duplicateFrame = (at = idx) => {
    const src = frames[at];
    if (!src) return;
    const copy = { ...structuredClone(src), id: crypto.randomUUID() };
    apply((d) => {
      const next = [...d.frames];
      next.splice(at + 1, 0, copy);
      return { ...d, frames: next };
    });
    setFrameIndex(at + 1);
  };

  const copyStyle = (at: number) => {
    const source = frames[at];
    const f = source ? frameForFormat(source, format) : undefined;
    if (!f) return;
    const p = f.photo ?? {};
    const photo = Object.fromEntries(
      (
        [
          "fit",
          "movement",
          "movement_intensity",
          "zoom_start",
          "zoom_end",
          "pan_x",
          "pan_y",
          "brightness",
          "background_color",
        ] as const
      )
        .filter((k) => p[k] !== undefined)
        .map((k) => [k, p[k]]),
    ) as FrameStyle["photo"];
    setStyleClip({
      transition_in: f.transition_in,
      photo,
      headline: pickStyle(f.headline),
      subline: pickStyle(f.subline),
    });
    toast("Style copied");
  };
  const pasteStyle = (at: number) => {
    if (!styleClip) return;
    updateFrameV(at, (f) => {
      let next = patchPhotoForFormat({ ...f, transition_in: at === 0 ? f.transition_in : styleClip.transition_in }, format, styleClip.photo);
      const effective = frameForFormat(f, format);
      if (styleClip.headline && effective.headline) next = patchTextForFormat(next, format, "headline", styleClip.headline);
      if (styleClip.subline && effective.subline) next = patchTextForFormat(next, format, "subline", styleClip.subline);
      return next;
    });
  };
  const replacePhoto = (at: number) => {
    replaceAt.current = at;
    replaceFormat.current = format;
    replaceRef.current?.click();
  };
  const onReplaceFile = async (file: File) => {
    if (!(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(file.type)) { toast.error("That file isn't a photo we can use. Try a JPG, PNG or WebP."); return; }
    setUploading(true);
    try {
      const up = await uploadMedia(file, "photo");
      updateFrameV(replaceAt.current, (f) => patchPhotoForFormat(f, replaceFormat.current, { asset_id: up.assetId, path: up.path, url: up.path, name: file.name, ...RESET_FRAMING }));
    } catch {
      toast.error("That photo couldn't be added. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const addLogo = async (raw: File, wanted: "light" | "dark" | "auto", saveToKit = false) => {
    try {
      const { prepareLogo, logoFileError } = await import("@/lib/stillframe/logo-file");
      const bad = logoFileError(raw);
      if (bad) { toast.error(bad); return; }
      const prep = await prepareLogo(raw);
      const variant = wanted === "auto" ? (prep.light ? "light" : "dark") : wanted;
      if (prep.warning) toast.warning(prep.warning);
      const up = await uploadMedia(prep.file, "logo");
      updateLogo(variant === "light"
        ? { path: displayDoc.project.logo.path ?? up.path, light_path: up.path, override_light_path: up.path, file_name: raw.name }
        : { path: up.path, dark_path: up.path, override_dark_path: up.path, file_name: raw.name });
      if (saveToKit && named) {
        await saveKit.mutateAsync({ id: named.id, draft: {
          name: named.name, colors: named.colors, headline_font: named.headline_font, subline_font: named.subline_font,
          logo_url: variant === "dark" ? up.path : named.logo_url, logo_dark_url: variant === "light" ? up.path : named.logo_dark_url,
        } });
        toast("Logo replaced and saved to your Brand kit");
      } else {
        toast("Logo replaced on this video only. Brand kit unchanged.");
      }
    } catch {
      toast.error("That logo couldn't be uploaded. Try again.");
    }
  };

  const makeLogo = async (variant: "light" | "dark") => {
    const lg = displayDoc.project.logo;
    const srcPath = variant === "light" ? (lg.dark_path ?? lg.path) : (lg.light_path ?? lg.path);
    if (!srcPath) return;
    try {
      const [{ monoLogo }, { getMediaUrl }] = await Promise.all([import("@/lib/stillframe/logo-file"), import("@/lib/stillframe/media")]);
      const url = await getMediaUrl(srcPath);
      if (!url) throw new Error("no url");
      const file = await monoLogo(url, variant === "light" ? "white" : "black", "logo");
      const up = await uploadMedia(file, "logo");
      updateLogo(variant === "light" ? { light_path: up.path, override_light_path: up.path } : { dark_path: up.path, override_dark_path: up.path });
      toast(`${variant === "light" ? "Light" : "Dark"} logo made`, { action: { label: "Undo", onClick: () => undo() } });
    } catch {
      toast.error("That version couldn't be made. Try uploading one instead.");
    }
  };

  const deleteFrame = useCallback((at?: number) => {
    if (frames.length <= 1) {
      toast("An ad needs at least one frame.");
      return;
    }
    const i = at ?? idx;
    apply((d) => ({ ...d, frames: d.frames.filter((_, j) => j !== i) }));
    setFrameIndex(Math.max(0, i - 1));
    toast(`Frame ${i + 1} deleted`, { action: { label: "Undo", onClick: () => undo() } });
  }, [apply, frames.length, idx, undo]);

  const reorder = (from: number, to: number) => {
    apply((d) => {
      const next = [...d.frames];
      const [moved] = next.splice(from, 1);
      if (moved) next.splice(to, 0, moved);
      return { ...d, frames: next };
    });
    setFrameIndex(to);
  };

  const addColorFrame = () => {
    const base = framePayloadFromPhoto({ assetId: null, path: null, name: null } as unknown as Parameters<typeof framePayloadFromPhoto>[0], 1);
    const frame = {
      ...(base as unknown as Frame),
      id: crypto.randomUUID(),
      project_id: doc.project.id,
      photo: { ...base.photo, asset_id: null, path: null, url: null, name: null, background: "solid", background_color: "#0071E3" } as Frame["photo"],
      headline: null,
    };
    const at = frames.length;
    apply((d) => ({ ...d, frames: [...d.frames, frame] }));
    setFrameIndex(at);
  };
  const removePhoto = (at: number) => {
    updateFrame(at, (f) => ({ ...f, photo: { ...f.photo, asset_id: null, path: null, url: null, name: null, background: "solid", background_color: f.photo?.background_color || "#0071E3" } }));
  };

  const addFiles = async (files: File[]) => {
    setUploading(true);
    try {
      const added: Frame[] = [];
      for (const file of files) {
        const photo = await uploadMedia(file, "photo");
        const payload = framePayloadFromPhoto(photo, 1);
        added.push({
          ...(payload as unknown as Frame),
          id: crypto.randomUUID(),
          project_id: doc.project.id,
          photo: payload.photo as Frame["photo"],
          headline: null,
        });
      }
      const at = frames.length;
      apply((d) => ({ ...d, frames: [...d.frames, ...added] }));
      setFrameIndex(at);
      toast(`${added.length} ${added.length === 1 ? "frame" : "frames"} added`);
    } catch {
      toast.error("Some photos couldn't be added. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const toggleFormat = (f: Format, on: boolean) =>
    apply((d) => {
      const set = new Set(d.project.formats);
      if (on) set.add(f);
      else if (set.size > 1) set.delete(f);
      return { ...d, project: { ...d.project, formats: ALL_FORMATS.filter((x) => set.has(x)) } };
    });

  const updateTextRef = useRef(updateText);
  updateTextRef.current = updateText;

  const actions: InspectorActions = {
    onResetBrand: (part) => { if (!named || readOnly) return; apply((d) => resetFrameToBrand(d, complianceKit ?? named, idx, part)); toast("Brand style restored.", { action: { label: "Undo", onClick: undo } }); },
    onKit: (id) => applyKit(kits?.find((k) => k.id === id) ?? null),
    onUseKitLogo: () => { if (named && !readOnly) apply((d) => useKitLogoInDoc(d, named)); },
    onPhoto: updatePhoto,
    onText: updateText,
    onMatchText: matchText,
    onLogo: updateLogo,
    onLogoVisible: (v) => updateFrameV(idx, (f) => patchFrameVisual(f, format, { logo_visible: v })),
    onLogoVariant: (v) => updateFrameV(idx, (f) => patchFrameVisual(f, format, { logo_variant: v })),
    onLogoScope: (scope) => applyV((d) => ({
      ...d,
      project: patchLogoForFormat(d.project, format, { show_on: scope }),
      frames: scope === "selected"
        ? d.frames.map((f, i) => patchFrameVisual(f, format, { logo_visible: i === idx }))
        : d.frames,
    })),
    onDuration: (sec, key) => {
      if (sameLength && frames.length > 1) apply((d) => ({ ...d, frames: d.frames.map((f) => ({ ...f, duration_sec: sec })) }), key ?? "duration-all");
      else setDuration(idx, sec);
    },
    sameLength,
    onSameLength: (on) => {
      setSameLength(on);
      if (on && frame) apply((d) => ({ ...d, frames: d.frames.map((f) => ({ ...f, duration_sec: frame.duration_sec })) }));
    },
    onPace: (pace: Pace) =>
      apply((d) => ({
        ...d,
        project: { ...d.project, pace },
        frames: d.frames.map((f) => ({ ...f, duration_sec: PACE_SECONDS[pace] })),
      })),
    onTransition: (patch: Partial<TransitionSettings>) => {
      const merge = (f: Frame) => ({ ...f, transition_in: { ...{ type: "cut" as const, speed: "smooth" as const }, ...f.transition_in, ...patch } });
      if (sameTransition) apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j === 0 ? f : merge(f))) }));
      else updateFrame(idx, merge);
    },
    sameTransition,
    onSameTransition: (on: boolean) => {
      setSameTransition(on);
      if (!on) return;
      const tr = frame?.transition_in;
      if (tr) apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j === 0 ? f : { ...f, transition_in: { ...tr } })) }));
    },
    onReplacePhoto: () => replacePhoto(idx),
    onPhotoAll: (patch, key) => applyV((d) => ({ ...d, frames: d.frames.map((f) => patchPhotoForFormat(f, format, patch)) }), key ? `${key}:${format}` : undefined),
    onPlayFrame: () => playFrame(idx),
    onMakeLogo: (v) => void makeLogo(v),
    onFontPreview: setFontPreview,
    onUndo: () => undo(),
    onAdjust: () => {
      setSelected("photo");
      setAdjusting((a) => !a);
    },
    onAddLogo: (file, variant, saveToKit) => void addLogo(file, variant, saveToKit),
  };

  const actionsForFrame = (i: number): InspectorActions => ({
    ...actions,
    onDuration: (seconds, key) => setDuration(i, seconds, key),
    onSameLength: (on) => {
      setSameLength(on);
      const target = frames[i];
      if (on && target) apply((d) => ({ ...d, frames: changeFrameLength(d.frames, i, target.duration_sec, true) }));
    },
    onTransition: (patch) => {
      apply((d) => ({ ...d, frames: d.frames.map((f, j) => (j > 0 && (sameTransition || j === i)) ? { ...f, transition_in: { ...f.transition_in, ...patch } } : f) }));
      playTransition(i, patch);
    },
    onSameTransition: (on) => {
      setSameTransition(on);
      const target = frames[i];
      if (on && target) apply((d) => ({ ...d, frames: d.frames.map((f, j) => j > 0 ? { ...f, transition_in: { ...target.transition_in } } : f) }));
    },
  });

  /* ---------------- keyboard */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") {
        if (isTyping(e.target)) return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (isTyping(e.target) || mod) return;
      if (e.key === "\\" && !e.altKey) { e.preventDefault(); setDrawerOpen((o) => !o); return; }
      if ((e.target as HTMLElement | null)?.closest('[role="dialog"], [role="menu"], [role="slider"], [role="switch"], [role="radiogroup"]')) return;
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        if (selected === "headline" || selected === "subline") {
          e.preventDefault();
          const cur = frame?.[selected]?.size_px ?? (selected === "headline" ? 108 : 48);
          const v = Math.min(240, Math.max(24, cur + (e.key === "ArrowUp" ? 4 : -4)));
          updateTextRef.current(selected, { size_px: v }, `${selected}-nudge`);
        }
        return;
      }
      if (e.key === "Escape" && adjusting) {
        setAdjusting(false);
        return;
      }
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        selectFrame(idx - 1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        selectFrame(idx + 1);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteFrame();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, togglePlay, selectFrame, idx, deleteFrame, selected, frames, adjusting]);

  useTipContext({ frame: idx + 1, size: format });
  if (!frame) return null;

  const formatIssues = (f: string) => fitIssues.filter((x) => x.format === f);
  const here = formatIssues(format)[0];
  const elsewhere = PREVIEW_SHAPES.filter((f) => f !== format && formatIssues(f).length);


  const section: RailKey | null = override === "background" ? "background" : override === "none" ? null
    : selected === "photo" || selected === "headline" || selected === "subline" || selected === "logo" ? selected : null;
  const selectEl = (el: ElementKey) => {
    setOverride(null);
    setSelected(el);
    if (el !== "photo") setAdjusting(false);
    if (el === "photo" || el === "headline" || el === "subline" || el === "logo") {
      // Phones open the sheet. On wider screens a collapsed panel stays collapsed: clicking the preview only selects.
      if (compact) setDrawerOpen(true);
      else if (drawerOpen) revealAt(el);
    }
  };
  /** Select a section's element without moving the panel. */
  const pickSection = (k: PanelSection) => {
    if (k === "timing") return;
    setAdjusting(false);
    if (k === "background") { setOverride("background"); return; }
    setOverride(null);
    setSelected(k);
  };
  const openAt = (k?: PanelTarget | null) => {
    setDrawerOpen(true);
    if (!k) return;
    if (k !== "photos") pickSection(k);
    revealAt(k);
  };
  /** A photo file dropped on the preview or a timeline frame replaces that frame's photo. */
  const dropPhoto = (at: number, file: File) => {
    if (readOnly) return;
    replaceAt.current = at;
    replaceFormat.current = format;
    void onReplaceFile(file);
  };
  const resetFrame = () => {
    if (readOnly) return;
    applyV((d) => {
      let next: EditorDoc = { ...d, frames: d.frames.map((f, j) => (j === idx ? patchPhotoForFormat(f, format, RESET_FRAMING) : f)) };
      for (const el of ["headline", "subline"] as const) {
        if (next.frames[idx]?.[el]) next = matchTextIn(next, el);
        if (named && next.frames[idx]?.[el]) next = resetFrameToBrand(next, complianceKit ?? named, idx, el);
      }
      return next;
    });
    toast(`Frame ${idx + 1} reset. Its words are unchanged.`, { action: { label: "Undo", onClick: () => undo() } });
  };
  const textScope = (el: "headline" | "subline") => {
    const undoIt = { action: { label: "Undo", onClick: () => undo() } };
    if (frame?.[el]?.same_on_all === false) { matchText(el); toast(`Frame ${idx + 1} matches the other frames again.`, undoIt); }
    else { updateText(el, { same_on_all: false }); toast(`Frame ${idx + 1} now has its own ${el} style. Other frames are unchanged.`, undoIt); }
  };
  const pickRail = (k: RailKey) => {
    if (k === section && drawerOpen) { setDrawerOpen(false); return; }
    setDrawerOpen(true);
    if (k === "background") { setOverride("background"); setAdjusting(false); }
    else selectEl(k);
  };
  const clearSelection = () => { setOverride("none"); setAdjusting(false); setKeyframe(null); };
  const ownStyle = { headline: frame?.headline?.same_on_all === false, subline: frame?.subline?.same_on_all === false };
  const offBrand = frameBrandMarkers(doc, complianceKit, idx, format);
  const offBrandFrames = doc.frames.flatMap((_, i) => doc.project.formats.some((f) => Object.values(frameBrandMarkers(doc, complianceKit, i, f)).some(Boolean)) ? [i] : []);
  const panelOffBrand = section === "headline" || section === "subline" || section === "logo" ? offBrand[section] : false;
  const eyebrow = section === "logo" ? "Whole video" : `Frame ${idx + 1} of ${frames.length}`;
  const px = FORMAT_SIZE[format];
  const nextBtn = exportDisabled ? (
    <AppButton size="sm" disabled>Next: Export <ChevronRight className="size-4" strokeWidth={1.7} /></AppButton>
  ) : (
    <AppButton asChild size="sm"><Link to="/app/ad/$id/export" params={{ id: doc.project.id }}><span className="hidden sm:inline">Next:</span> Export <ChevronRight className="size-4" strokeWidth={1.7} /></Link></AppButton>
  );
  const inspectorFor = (sec: RailKey | null, folded: boolean) => (
    <div className={cn(readOnly && "pointer-events-none select-none")} aria-readonly={readOnly || undefined}>
      <Inspector
        embedded
        offBrand={offBrand}
        hideKit
        doc={displayDoc}
        endSeconds={endSeconds}
        frame={frame}
        frameIndex={idx}
        format={format}
        selected={selected}
        kit={kit} kits={kits ?? []} kitId={doc.project.brand_kit_id ?? null}
        adjusting={adjusting}
        image={frame?.photo?.path ? images.get(frame.photo.path) : undefined}
        keyframe={keyframe}
        onKeyframe={setKeyframe}
        section={sec ?? undefined}
        folded={folded ? { photoScope } : undefined}
        onEditBackground={() => { if (compact) { setDrawerOpen(true); setOverride("background"); setAdjusting(false); } else openAt("background"); }}
        onSelect={selectEl}
        actions={actions}
      />
    </div>
  );
  const brandKitSelector = <StudioKitRow kits={kits} kitId={doc.project.brand_kit_id ?? null} onKit={actions.onKit} disabled={readOnly} />;
  const panelKit = (
    <StudioKitRow kits={kits} kitId={doc.project.brand_kit_id ?? null} onKit={actions.onKit} disabled={readOnly}
      after={<button type="button" onClick={() => setDrawerOpen(false)} aria-label="Hide panel" title="Hide panel (\)" className="-mr-2 grid size-8 min-h-0 min-w-0 shrink-0 place-items-center rounded-lg text-ap-ink outline-hidden hover:bg-ap-panel focus-visible:shadow-ap-focus"><ChevronLeft className="size-[18px]" strokeWidth={1.7} /></button>} />
  );
  const timingActions = actionsForFrame(idx);
  const timingSection = sourceFrame ? (
    <div className={cn("space-y-4", readOnly && "pointer-events-none select-none")}>
      <TimingPanel frames={frames} frame={sourceFrame} actions={timingActions} endSeconds={endSeconds} />
      <div className="space-y-4 border-t border-ap-hairline pt-4">
        <div className="text-[13px] text-ap-body nums">Transition into this frame</div>
        <TransitionPanel frames={frames} frame={sourceFrame} first={idx === 0} actions={timingActions} />
      </div>
    </div>
  ) : null;
  const adPhotos: PanelPhoto[] = [];
  displayDoc.frames.forEach((f, i) => {
    const p = f.photo;
    if (!p?.path) return;
    const hit = adPhotos.find((x) => x.path === p.path);
    if (hit) hit.frames.push(i + 1);
    else adPhotos.push({ path: p.path, asset_id: p.asset_id ?? null, url: p.url ?? null, name: p.name ?? null, frames: [i + 1] });
  });
  const pickPhoto = (p: PanelPhoto) => {
    if (readOnly || p.path === frame.photo?.path) return;
    updateFrameV(idx, (f) => patchPhotoForFormat(f, format, { asset_id: p.asset_id, path: p.path, url: p.url ?? p.path, name: p.name, ...RESET_FRAMING }));
  };
  const shownText = frame.headline?.text?.trim() ? frame.headline : frame.subline?.text?.trim() ? frame.subline : null;
  const animLabel = ANIMATIONS.find((a) => a.value === (shownText?.animation ?? "none"))?.label ?? "None";
  const frameSummary = `${(frame.photo?.fit ?? "fill") === "fit" ? "Fit" : "Fill"} · ${formatSeconds(frame.duration_sec)}s · ${animLabel === "None" ? "No animation" : animLabel}`;

  const placeholders = placeholderIssues(doc.frames, doc.project.formats);
  const notice = (placeholders.length || format !== doc.project.primary_format || here || elsewhere.length > 0) ? (
    <>
      <PlaceholderBlockNotice issues={placeholders} editId={doc.project.id} />
      {format !== doc.project.primary_format && (
        <div role="status" className="flex max-w-[560px] flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-[8px] bg-ap-amber-soft px-3.5 py-2 text-[13px] text-ap-amber shadow-ap-soft">
          <span className="nums">{mode === "auto"
            ? `Previewing ${format}, adapted automatically from your main size ${doc.project.primary_format}.`
            : `Previewing ${format}, customized. Changes to ${doc.project.primary_format} won't move it.`}</span>
          {!readOnly && (
            <span className="flex gap-3">
              <button type="button" className="font-semibold text-ap-blue" onClick={() => changeMain(format)}>Make main size</button>
              {mode === "auto"
                ? <button type="button" className="font-semibold text-ap-blue" onClick={() => applyV((d) => d)}>Customize this size</button>
                : <button type="button" className="font-semibold text-ap-blue" onClick={() => resetToAuto(format)}>Reset to auto</button>}
            </span>
          )}
        </div>
      )}
      {(here || elsewhere.length > 0) && (
        <p className="max-w-[560px] rounded-[8px] bg-ap-card px-3 py-1.5 text-[12px] leading-snug text-ap-amber shadow-ap-soft" role="status">
          {here ? (
            <>
              In {format},{" "}
              <button type="button" className="font-semibold underline underline-offset-2" onClick={() => selectFrame(here.frame)}>frame {here.frame + 1}</button>
              : {here.text}. Try a smaller size or another position.
            </>
          ) : (
            <>Check {elsewhere.join(" and ")} — tap it to see where.</>
          )}
        </p>
      )}
    </>
  ) : undefined;

  // Floating quick controls over the preview; hidden while the video plays.
  const toolbar = !playing && section ? (
    <EditToolbar section={section} frame={frame} frameIndex={idx} fonts={cycleFonts} logo={displayDoc.project.logo} hasLogo={Boolean(doc.project.logo.path || doc.project.logo.light_path || doc.project.logo.dark_path)} actions={actions} more={!compact && !drawerOpen} onOpen={() => (compact ? setDrawerOpen(true) : openAt(section))} />
  ) : null;
  const showDraft = canDraft && !readOnly && doc.frames.some((f) => f.photo?.path);
  const drawer = <EditDrawer offBrand={panelOffBrand} open={drawerOpen} compact={compact} onClose={() => setDrawerOpen(false)} section={section} eyebrow={eyebrow} header={compact ? brandKitSelector : undefined}>{inspectorFor(section, false)}</EditDrawer>;
  const draftOffer = canDraft && !readOnly && doc.frames.some((f) => f.photo?.path) && reelHasNoOwnText(doc);
  return (
    <StudioShell
      adId={doc.project.id}
      step="edit"
      narrow="fixed"
      panelFit
      title={{ name: doc.project.name, onRename: (name) => apply((d) => ({ ...d, project: { ...d.project, name } })), status: readOnly ? undefined : status, readOnly }}
      undo={{ canUndo: canUndo && !readOnly, canRedo: canRedo && !readOnly, onUndo: undo, onRedo: redo }}
      draft={showDraft ? <DraftReelButton onOpen={() => setDraftOpen(true)} /> : null}
      menu={<AdMenu doc={doc} readOnly={readOnly} />}
      next={nextBtn}
      banner={<>
      {banner}
      {compact && draftOffer && <DraftReelOffer projectId={doc.project.id} onOpen={() => setDraftOpen(true)} />}
      {canDraft && !readOnly && <DraftReelDialog open={draftOpen} onOpenChange={setDraftOpen} doc={doc} images={images} brand={named?.name ?? ""}
        onUse={(v, replaceText) => { apply((d) => applyDraftToDoc(d, v, { replaceText })); setFrameIndex(0); toast(`${v.name} applied`, { action: { label: "Undo", onClick: () => undo() } }); }} />}
      <input
        ref={replaceRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void onReplaceFile(f);
        }}
      />
      </>}
      kit={drawerOpen ? panelKit : undefined}
      panel={
        <EditPanel
          open={drawerOpen}
          onExpand={openAt}
          reveal={reveal}
          selected={section}
          frameIndex={idx}
          frameCount={frames.length}
          range={frameRange(frames, idx)}
          summary={frameSummary}
          readOnly={readOnly}
          onResetFrame={resetFrame}
          onSaveLook={() => { copyStyle(idx); toast("Look saved. Right-click another frame in the timeline and choose Paste Style."); }}
          photoScope={photoScope}
          onPhotoScope={(v) => { setPhotoScope(v); if (v === "all") actions.onPhotoAll?.(photoAllPatch(frame.photo ?? {})); }}
          ownText={ownStyle}
          customText={{ headline: offBrand.headline, subline: offBrand.subline }}
          onTextScope={textScope}
          logoOffBrand={offBrand.logo}
          renderSection={(k) => (k === "timing" ? timingSection : inspectorFor(k, true))}
          onSectionOpen={pickSection}
          photos={adPhotos}
          currentPhoto={frame.photo?.path ?? null}
          onPickPhoto={pickPhoto}
          onUpload={() => replacePhoto(idx)}
          uploading={uploading}
        />
      }
      stage={<>
          <div className="flex h-14 shrink-0 items-center gap-3">
            <span className="hidden shrink-0 whitespace-nowrap text-[12px] font-semibold text-ap-badge md:inline">Preview as</span>
            <PillSwitch
              tip="previewAs"
              label="Preview as"
              value={format}
              onChange={(f) => setFormat(f)}
              options={PREVIEW_SHAPES.map((f) => ({
                value: f,
                label: (
                  <span className="studio-mono inline-flex items-center gap-1.5">
                    {f}
                    {doc.project.formats.includes(f) && <span className="size-1.5 rounded-full bg-ap-blue" aria-label="will be exported" title={f === doc.project.primary_format ? "Main size, will be exported" : "Will be exported"} />}
                    {f === doc.project.primary_format
                      ? <span className="sr-only">main size</span>
                      : formatMode(doc.project, f) === "custom"
                        ? <span className="text-[9px] font-semibold uppercase text-ap-muted" title="Customized: changes to the main size won't move it">C</span>
                        : <span className="sr-only">adapted automatically</span>}
                    {formatIssues(f).length > 0 && <span className="size-1.5 rounded-full bg-ap-amber" aria-label="has a fit problem" />}
                  </span>
                ),
              }))}
            />
            <div className="flex min-w-0 flex-1 justify-center">
              {!section && !playing && <span className="truncate text-[13px] text-ap-faint">Click anything on the preview to edit it</span>}
            </div>
            <Chip selected={grid} onClick={toggleGrid} title="Grid guide (not exported)">Grid</Chip>
            {format === "9:16" && <Chip selected={safeZones} onClick={() => setSafeZones((v) => !v)} title="Reels / TikTok safe zones">Safe zones</Chip>}
          </div>
            <StudioCanvas ratio={FORMAT_RATIO[format]} label={`${format} · ${px.width} × ${px.height}`} notice={<>{toolbar}{notice}</>} foot={!compact && draftOffer && !playing ? <DraftReelOffer float projectId={doc.project.id} onOpen={() => setDraftOpen(true)} /> : undefined} onEmptyClick={clearSelection}>
              <div className={cn("h-full w-full", readOnly && "pointer-events-none select-none")}
                onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
                onDrop={(e) => { const file = e.dataTransfer.files[0]; if (!file) return; e.preventDefault(); dropPhoto(idx, file); }}>
                <Stage
                  doc={stageDoc}
                  brand={brand}
                  frameIndex={idx}
                  format={format}
                  aspect={FORMAT_RATIO[format]}
                  time={time}
                  playing={playing}
                  selected={override ? "timing" : selected}
                  images={images}
                  version={version}
                  onSelect={selectEl}
                  onMove={moveElement}
                  onText={setText}
                  adjusting={(adjusting || Boolean(keyframe)) && selected === "photo"}
                  adjustHint={keyframe ? `Setting the ${keyframe} · drag to move · scroll to zoom` : undefined}
                  sizeOf={sizeOf}
                  onResize={resizeEl}
                  onFocus={onStageFocus}
                  onAdjustDone={() => { setAdjusting(false); setKeyframe(null); }}
                  overlay={(format === "9:16" && safeZones) || grid ? (
                    <>
                      {format === "9:16" && safeZones && (
                        <>
                          <div className="absolute inset-x-0 top-0 h-[14%] bg-ap-red/25" />
                          <div className="absolute inset-x-0 bottom-0 h-[22%] bg-ap-red/25" />
                        </>
                      )}
                      {grid && <GridGuide />}
                    </>
                  ) : undefined}
                />
              </div>
            </StudioCanvas>
          {compact && drawer}
      </>}
      bottom={
        <StudioBottom playing={playing} onTogglePlay={togglePlay} time={time} total={total} frames={frames.length}
          onStart={() => selectFrame(0)} onPrev={() => selectFrame(idx - 1)} onNext={() => selectFrame(idx + 1)}
          tools={readOnly ? undefined : <>
            <TimelineTool onClick={() => duplicateFrame()} title={`Duplicate frame ${idx + 1}`}><Copy className="size-3.5" strokeWidth={1.7} />Duplicate</TimelineTool>
            <AddFrameMenu onAddFiles={addFiles} onAddColorFrame={addColorFrame}>
              <TimelineTool disabled={uploading}><Plus className="size-3.5" strokeWidth={1.7} />Frame</TimelineTool>
            </AddFrameMenu>
          </>}>
          <FrameRail
            doc={doc}
            format={format}
            frameIndex={idx}
            images={images}
            version={version}
            uploading={uploading}
            time={time}
            editable={!readOnly}
            onSelect={selectFrame}
            actionsForFrame={actionsForFrame}
            endSeconds={endSeconds}
            onReorder={reorder}
            onAddFiles={addFiles}
            canPaste={Boolean(styleClip)}
            onDuplicate={duplicateFrame}
            onReplacePhoto={replacePhoto}
            onAddColorFrame={addColorFrame}
            onRemovePhoto={removePhoto}
            onCopyStyle={copyStyle}
            onPasteStyle={pasteStyle}
            onDelete={(i) => deleteFrame(i)}
            onDropPhoto={dropPhoto}
            onOpenTiming={compact ? undefined : (i) => { selectFrame(i); openAt("timing"); }}
            offBrandFrames={offBrandFrames}
            warningFrames={[...new Set([...placeholders.map((issue) => issue.photo - 1), ...fitIssues.map((issue) => issue.frame)])]}
          />
        </StudioBottom>
      }
      after={<EditRail value={drawerOpen ? section : null} onChange={pickRail} open={drawerOpen} onToggle={() => setDrawerOpen((v) => !v)} compact ownStyle={ownStyle} />}
    />
  );
}

/** Rule-of-thirds guide drawn over the edit preview only; never part of renderAt or exports. */
function GridGuide() {
  const line = "absolute bg-background/60 shadow-sm shadow-foreground/40";
  return (
    <div aria-hidden className="absolute inset-0">
      <div className={cn(line, "inset-y-0 left-1/3 w-px")} />
      <div className={cn(line, "inset-y-0 left-2/3 w-px")} />
      <div className={cn(line, "inset-x-0 top-1/3 h-px")} />
      <div className={cn(line, "inset-x-0 top-2/3 h-px")} />
      <div className="absolute left-1/2 top-1/2 h-4 w-px -translate-x-1/2 -translate-y-1/2 bg-background/40" />
      <div className="absolute left-1/2 top-1/2 h-px w-4 -translate-x-1/2 -translate-y-1/2 bg-background/40" />
    </div>
  );
}
