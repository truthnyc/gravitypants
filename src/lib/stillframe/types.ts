export const WORKSPACE_ID = "00000000-0000-4000-8000-000000000001";

export type Format = "9:16" | "4:5" | "1:1" | "16:9" | "5:4";
export type Pace = "relaxed" | "standard" | "fast";
export type LogoPosition =
  | "top-left"
  | "top-center"
  | "top-right"
  | "bottom-left"
  | "bottom-center"
  | "bottom-right";

export type LogoSettings = {
  /** Whole-video "Show logo" switch; undefined means shown. */
  enabled?: boolean;
  format_overrides?: Partial<Record<Format, Omit<LogoSettings, "format_overrides" | "positions" | "frame_positions" | "kit_stamp">>>;
  asset_id?: string | null;
  path?: string | null;
  light_path?: string | null;
  dark_path?: string | null;
  /** This ad's own logo files (replaced in the editor); effective logo = override ?? brand kit logo. */
  override_light_path?: string | null;
  override_dark_path?: string | null;
  /** File name of the last logo uploaded in the editor. */
  file_name?: string | null;
  version?: "auto" | "light" | "dark";
  size_pct?: number;
  opacity?: "solid" | "soft";
  show_on?: "all" | "first_last" | "selected";
  positions?: Partial<Record<Format, LogoPosition | string>>;
  /** Per-frame position overrides, keyed by frame id then format. */
  frame_positions?: Record<string, Partial<Record<Format, string>>>;
  /** updated_at of the brand kit last applied, so later kit edits flow into the ad. */
  kit_stamp?: string | null;
};

export type EndCard = {
  enabled?: boolean;
  cta_text?: string;
  /** "last_photo" draws a softly blurred last photo behind the card instead of a flat colour. */
  background?: "color" | "last_photo";
};

export type PhotoSettings = {
  asset_id?: string | null;
  path?: string | null;
  url?: string | null;
  fit?: "fill" | "fit";
  focus?: { x: number; y: number };
  /** extra crop zoom for Fill, 1..3 */
  zoom?: number;
  /** photo scale in percent, 50..200 (replaces zoom) */
  scale?: number;
  /** photo centre offset from frame centre, % of frame width / height, -60..60 (replaces focus) */
  offset_x?: number;
  offset_y?: number;
  movement?: "none" | "slow_zoom_in" | "slow_zoom_out" | "pan_left" | "pan_right" | "pan_up" | "pan_down" | "custom";
  /** how much the preset movement travels */
  movement_intensity?: "subtle" | "standard" | "dramatic";
  /** custom movement: zoom at the start / end of the frame, 1..1.5 */
  zoom_start?: number;
  zoom_end?: number;
  /** custom movement: sideways / vertical travel, -1..1 */
  pan_x?: number;
  pan_y?: number;
  brightness?: number;
  background_color?: string | null;
  /** What shows wherever the photo doesn't cover the frame; defaults to blur unless a colour was set. */
  background?: "blur" | "solid" | "gradient";
  /** Two-stop 160° gradient used when background is "gradient". */
  background_gradient?: [string, string] | null;
  /** Friendly photo name from the uploaded file. */
  name?: string | null;
};

export type TransitionSettings = {
  type: "cut" | "fade" | "slide" | "zoom" | "wipe" | "dip_black";
  speed: "smooth" | "quick";
};

export type TextSettings = {
  text?: string;
  font_family?: string | null;
  font_weight?: number | null;
  size_px?: number;
  color?: string;
  animation?: "none" | "rise" | "fade" | "pop" | "typewriter";
  position?: string;
  same_on_all?: boolean;
  keep_under_headline?: boolean;
  /** Subline only, when stacked: sit above the headline (as an eyebrow) instead of under it. */
  above_headline?: boolean;
  /** Text alignment inside the block; defaults to the position column. */
  align?: "left" | "center" | "right" | null;
  /** Show the words in capitals. */
  all_caps?: boolean;
  /** Tracking in 1/100 em (e.g. 10 = 0.1em). */
  letter_spacing?: number;
  /** Line height multiplier of font size. */
  line_height?: number;
  /** Subline only: show an image (second logo / badge) instead of text. */
  mode?: "text" | "image";
  image_path?: string | null;
  /** Image width as % of frame width. */
  image_size_pct?: number;
  /** Wrap width cap as % of frame width (set on sizes adapted automatically). */
  max_width_pct?: number;
  /** Seconds to wait before the words appear, so the photo is seen first. */
  delay_sec?: number;
};

export type Frame = {
  format_overrides?: Partial<Record<Format, FrameVisualSettings>>;
  id: string;
  project_id: string;
  sort_order: number;
  duration_sec: number;
  photo: PhotoSettings;
  transition_in: TransitionSettings;
  headline: TextSettings | null;
  subline: TextSettings | null;
  logo_visible: boolean;
  /** Optional logo artwork override for this frame; falls back to the ad setting. */
  logo_variant?: "auto" | "light" | "dark" | null;
};

export type Project = {
  id: string;
  workspace_id: string;
  name: string;
  primary_format: Format;
  formats: Format[];
  /** Non-main sizes the user customized; other non-main sizes adapt from the main size. */
  custom_formats?: Format[];
  pace: Pace;
  logo: LogoSettings;
  end_card: EndCard;
  is_template: boolean;
  brand_kit_id?: string | null;
  /** Reusable template kit this ad was made from. */
  template_id?: string | null;
  deleted_at: string | null;
  thumbnail_url: string | null;
  /** Slide picked as the reel's thumbnail on Export; the first slide when empty. */
  cover_frame_id?: string | null;
  /** Saved poster of the reel as it looks; older reels have none until Export is opened. */
  thumb_path?: string | null;
  created_at: string;
  updated_at: string;
};

export type ProjectWithFrames = Project & { frames: Frame[] };

export type PhotoMotionKey = "movement" | "movement_intensity" | "zoom_start" | "zoom_end" | "pan_x" | "pan_y";
export type FrameVisualSettings = {
  photo?: Omit<PhotoSettings, PhotoMotionKey>;
  headline?: Omit<TextSettings, "animation"> | null;
  subline?: Omit<TextSettings, "animation"> | null;
  logo_visible?: boolean;
  logo_variant?: Frame["logo_variant"];
};

export const DEFAULT_LOGO: LogoSettings = {
  asset_id: null,
  version: "auto",
  size_pct: 16,
  opacity: "solid",
  show_on: "all",
  positions: { "9:16": "top-right", "4:5": "top-right", "1:1": "top-right", "16:9": "bottom-right", "5:4": "top-right" },
};

export const FORMAT_RATIO: Record<Format, number> = {
  "9:16": 9 / 16,
  "4:5": 4 / 5,
  "1:1": 1,
  "16:9": 16 / 9,
  "5:4": 5 / 4,
};

export function formatSeconds(totalSeconds: number) {
  const rounded = Math.round(totalSeconds * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/** Ad text colors are content, not UI chrome. Used when the Brand Kit has none. */
export const TEXT_COLORS = ["#FFFFFF", "#1D1D1F", "#FFD60A", "#FF6B4A", "#0071E3", "#7D3BD6"];

export type BrandLogoRole = "primary" | "reversed" | "icon" | "other";
export type BrandLogo = { id: string; path: string; name: string; role: BrandLogoRole };
export type CustomFont = { family: string; path: string };

export type BrandKit = {
  brief?: import("./kit-brief").KitBrief | null;
  id: string;
  workspace_id: string;
  logos: BrandLogo[];
  colors: string[];
  headline_font: string | null;
  body_font: string | null;
  default_logo_positions: Partial<Record<Format, string>>;
  logo_size_pct: number;
  end_card: EndCard;
  custom_fonts: CustomFont[];
};

export const PACE_SECONDS: Record<Pace, number> = { relaxed: 3.5, standard: 2.5, fast: 1.5 };

/** A named, shareable brand kit (brand_kits table). Logos are brand-assets paths. */
export type NamedBrandKit = {
  brief?: import("./kit-brief").KitBrief | null;
  id: string;
  workspace_id: string;
  name: string;
  logo_url: string | null;
  logo_dark_url: string | null;
  colors: string[];
  headline_font: string | null;
  subline_font: string | null;
  is_default: boolean;
  created_by: string | null;
  updated_at: string;
  /** Optional look; null/absent keeps today's behaviour. */
  style?: KitStyle | null;
  /** Optional voice for copy suggestions. */
  voice?: KitVoice | null;
};

export type KitTextSize = "s" | "m" | "l";
export type KitTextStyle = {
  weight?: number | null;
  size?: KitTextSize | null;
  all_caps?: boolean | null;
  letter_spacing?: number | null;
  align?: "left" | "center" | "right" | null;
  animation?: TextSettings["animation"] | null;
};
export type KitStyle = {
  headline?: KitTextStyle | null;
  subline?: KitTextStyle | null;
  /** When true, text colour swatches show only the kit colours (+ white/black if chosen). */
  colors_allowed?: boolean | null;
  include_white?: boolean | null;
  include_black?: boolean | null;
  positions?: Partial<Record<Format, string>> | null;
  subline_with_headline?: boolean | null;
  pace?: Pace | null;
  transition?: TransitionSettings["type"] | null;
};
export type KitVoice = { tone?: string | null; examples?: string[] | null; banned?: string[] | null };
