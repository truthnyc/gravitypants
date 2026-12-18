/**
 * Studio tooltips: every text lives in TIPS, keyed by action, so the wording is edited in one place.
 * An element gets its tip from `data-tip="<key>"`, or from its own name (aria-label or visible text)
 * matched against an entry's name, `match` list or PATTERNS, or from the setting row it sits in.
 */
import { useEffect, useSyncExternalStore } from "react";

export type TipContext = {
  /** Current frame number, from 1. */
  frame?: number | undefined;
  /** Size shown on the preview, such as 9:16. */
  size?: string | undefined;
  playing?: boolean | undefined;
  /** Name of the hovered element. */
  label: string;
  /** `data-tip-arg` of the hovered element, or the captured part of a pattern. */
  arg: string;
};
type Text = string | ((c: TipContext) => string);
export type Tip = { name: Text; text?: Text; keys?: string[]; match?: string[] };

const isMac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
const MOD = isMac ? "⌘" : "Ctrl";
const frameOr = (c: TipContext) => (c.frame ? `frame ${c.frame}` : "this frame");
const sizeNote = (c: TipContext) => (c.size ? ` Saved for this size: ${c.size}.` : "");

export const TIPS = {
  // Top bar
  undo: { name: "Undo", text: "Takes back your last change.", keys: [`${MOD}Z`] },
  redo: { name: "Redo", text: "Puts back what you undid.", keys: isMac ? ["⇧⌘Z"] : ["Ctrl", "Shift", "Z"] },
  help: { name: "Help", text: "Tooltips, keyboard shortcuts and the guide." },
  more: { name: "More", text: "Make another, save as a template, archive and more." },
  reelName: { name: "Reel name", text: "Click to rename. Only you see this name." },
  draftReel: { name: "Draft this reel", text: "Writes the text and orders your photos for you. You can change everything after." },
  saved: { name: "Saved", text: "Every change is saved for you." },
  stepFormat: { name: "1 · Format", text: "Pick the main size you design in." },
  stepPhotos: { name: "2 · Photos", text: "Add and order your photos. Each one becomes a frame." },
  stepEdit: { name: "3 · Edit", text: "Set the text, logo, movement and timing." },
  stepExport: { name: "4 · Export", text: "Choose sizes and file types, then make the files." },
  stepShare: { name: "5 · Share", text: "Download your files or show the reel in the Directory." },
  brandKit: { name: "Brand kit", text: "Your fonts, colours and logo. New text and logos start from this kit." },
  manageKit: { name: "Manage brand kit", text: "See what is in this kit, or open your Brand kits to change it.", match: ["manage"] },
  backToReels: { name: "Reels", text: "Back to your list of reels. Your work is saved." },
  home: { name: "Gravity Pants home", text: "Leaves the studio. Your work is saved." },
  nextStep: { name: (c) => `Next: ${c.arg}`, text: "Goes to the next step. Your work is saved." },
  startDraft: { name: "Draft", text: "Makes three drafts from your photos for you to pick from.", match: ["draft"] },
  notNow: { name: "Not now", text: "Hides this. Draft this reel stays in the top bar." },
  fixText: { name: "Go to this text", text: "Opens the frame and size that still has placeholder words." },
  shareDone: { name: "Done", text: "Leaves the studio and goes back to your reels." },
  sharePublish: { name: "Publish", text: "Saves the details and shows this reel in the Directory.", match: ["publish", "submit for review"] },
  shareSave: { name: "Save changes", text: "Saves what you changed about how this reel is shared." },

  // Preview
  previewAs: { name: (c) => `Preview as ${c.label}`, text: "Shows the reel in this size. A blue dot means the size will be exported." },
  mainSize: { name: (c) => `Main size ${c.label}`, text: "You design in this size. Other sizes are adapted from it." },
  grid: { name: "Grid", text: "Shows thirds over the preview to help you line things up. Never exported." },
  safeZones: { name: "Safe zones", text: "Shades the parts that Reels and TikTok cover with their own buttons." },
  previewPhoto: { name: "Photo", text: "Click to select. Drag to move, scroll to scale." },
  previewHeadline: { name: "Headline", text: "Click to select, double-click to type. Drag to move it." },
  previewSubline: { name: "Subline", text: "Click to select, double-click to type. Drag to move it." },
  previewLogo: { name: "Logo", text: (c) => `Click to select, drag to move.${sizeNote(c)}` },

  // Floating toolbar
  toolReplace: { name: "Replace", text: "Swap this for another picture.", match: ["replace", "replace photo"] },
  toolSmaller: { name: (c) => `Smaller ${c.arg}`, text: "One step smaller." },
  toolLarger: { name: (c) => `Larger ${c.arg}`, text: "One step larger." },
  toolFit: { name: "Fill or Fit", text: "Fill crops the photo to cover the frame. Fit shows the whole photo." },
  toolCenter: { name: "Center", text: "Puts the photo back in the middle. Keeps the scale." },
  toolReset: { name: "Reset", text: "Back to how it started: centred, 100%." },
  toolFont: { name: "Next font", text: "Steps through your brand, recent and popular fonts. The full list is in the panel." },
  toolColour: { name: "Colour", text: "Opens the colours in the panel." },
  toolShowOn: { name: "Show logo on", text: "Click to switch: all frames, first and last, or one frame." },
  toolMore: { name: "More settings", text: "Opens the panel with every setting for this." },

  // Panel
  showPanel: { name: "Show panel", text: "Opens the settings panel.", keys: ["\\"] },
  hidePanel: { name: "Collapse panel", text: "Tucks the settings away for a bigger preview.", keys: ["\\"], match: ["hide panel"] },
  panelSettings: { name: "Settings", text: (c) => `Everything you can change on ${frameOr(c)}.` },
  panelPhotos: { name: "Photos", text: (c) => `Every photo in this reel. Click one to use it on ${frameOr(c)}.` },
  resetFrame: { name: "Reset frame", text: (c) => `Puts ${frameOr(c)} back: photo framing and text style. Your words stay.` },
  saveLook: { name: "Save as look", text: (c) => `Copies the style of ${frameOr(c)} so you can use it on other frames.` },
  photoScope: { name: "Photo changes apply to", text: "This frame, or all frames. Click to switch." },
  styleScope: { name: "Style applies to", text: (c) => `All frames, or only ${frameOr(c)}. Words always stay per frame.` },
  sectionPhoto: { name: "Photo", text: "Framing, scale, movement and brightness." },
  sectionBackground: { name: "Background", text: "What shows behind or around the photo on this frame." },
  sectionHeadline: { name: "Headline", text: "The big words, and how they look." },
  sectionSubline: { name: "Subline", text: "The smaller line under the headline, or a badge image." },
  sectionLogo: { name: "Logo", text: "Where and when your logo shows. One setting for the whole video." },
  sectionTiming: { name: "Timing & transition", text: "How long each frame shows and how it changes to the next." },
  uploadPhoto: { name: "Upload a photo", text: "Adds a photo from your device.", match: ["upload a photo", "upload", "upload photos", "add photos"] },
  panelPhoto: { name: (c) => c.label.split(":")[0] ?? "Photo", text: (c) => `Click to put this photo on ${frameOr(c)}.` },

  // Photo and background settings
  fill: { name: "Fill the frame", text: "Fill crops the photo to cover the frame. Fit shows the whole photo with the background around it." },
  scale: { name: "Scale", text: "Makes the photo bigger or smaller. Below 100% the background shows around it." },
  scaleDown: { name: "Scale down", text: "5% smaller." },
  scaleUp: { name: "Scale up", text: "5% bigger." },
  centerPhoto: { name: "Center photo", text: "Puts the photo back in the middle at this scale." },
  resetFraming: { name: "Reset framing", text: "Back to centred at 100%." },
  movement: { name: "Movement", text: "How the photo moves while the frame shows." },
  amount: { name: "Amount", text: "How far the photo moves." },
  startFraming: { name: "Start framing", text: "Set where the photo sits when the frame begins." },
  endFraming: { name: "End framing", text: "Set where the photo sits when the frame ends. It glides between the two." },
  previewMovement: { name: "Preview movement", text: "Plays this frame once so you can see the move." },
  brightness: { name: "Brightness", text: "Darken the photo to make white text easier to read, or lighten it." },
  background: { name: "Background", text: "A colour, a gradient or a blurred copy of the photo." },
  backgroundType: { name: "Background", text: "A colour, a gradient or a blurred copy of the photo.", match: ["solid colour", "gradient", "blurred photo"] },
  hex: { name: "Hex colour", text: "Type an exact colour, such as #0071E3." },
  everyFrame: { name: "Use on every frame", text: "Copies this to all frames in the reel." },
  show85: { name: "Scale photo to 85%", match: ["scale photo to 85% to show it"], text: "Shrinks the photo a little so the background shows around it." },

  // Text settings
  headlineText: { name: "Headline", text: (c) => `The words on ${frameOr(c)}. Words are always per frame.` },
  sublineText: { name: "Subline", text: (c) => `The smaller line on ${frameOr(c)}. Leave it empty to hide it.` },
  suggest: { name: "Suggest", text: "Writes three options from your photo and brand. Pick one or keep yours." },
  useSuggestion: { name: "Use this", text: "Click to put these words on the frame. Undo brings yours back." },
  moreSuggestions: { name: "More options", text: "Writes three new options." },
  closeSuggest: { name: "Close", text: "Hides the suggestions and keeps your words." },
  suggestHint: { name: "Direction for suggestions", text: "Optional. Say what you want, such as holiday or playful." },
  sublineIs: { name: "Subline is", text: "Plain text, or a small image such as a badge or a price tag." },
  keepWithHeadline: { name: "Keep with headline", text: "The subline moves with the headline instead of having its own place." },
  order: { name: "Order", text: "Which comes first: the headline or the subline." },
  style: { name: "Style", text: "Brand style follows your Brand kit. Custom lets you change every detail." },
  position: { name: "Position", text: (c) => `Where it sits on the frame.${sizeNote(c)}` },
  font: { name: "Font", text: "Brand fonts come first, then recent and popular ones." },
  weight: { name: "Weight", text: "How bold the letters are." },
  size: { name: "Size", text: (c) => `How big it is.${sizeNote(c)}` },
  colour: { name: "Colour", text: "Brand colours come first.", match: ["color", "colour"] },
  align: { name: "Align", text: "Left, centre or right." },
  animation: { name: "Animation", text: "How the words come in when the frame starts." },
  letterSpacing: { name: "Letter spacing", text: "The space between letters." },
  lineHeight: { name: "Line height", text: "The space between lines." },
  allCaps: { name: "All capitals", text: "Shows the words in capitals without retyping them." },
  imageSize: { name: "Image size", text: "How wide the badge image is." },
  brandReset: { name: "Back to brand style", text: "Drops your custom changes and follows the Brand kit again.", match: ["back to brand style", "reset to brand style", "reset to brand"] },

  // Logo
  showLogo: { name: "Show logo", text: "Turns the logo on or off for the whole video." },
  showOn: { name: "Show on", text: "All frames, only the first and last, or only this frame." },
  logoPosition: { name: "Logo position", text: (c) => `Saved for this size: ${c.arg || c.size || "the one on the preview"}` },
  seeThrough: { name: "See-through", text: "Makes the logo lighter so it sits quietly over the photo." },
  logoUse: { name: "Use", text: "Auto picks the light or dark logo that reads best on each frame." },
  uploadLogo: { name: "Upload logo", text: "Use a different logo on this reel only." },
  kitLogo: { name: "Use the kit logo", text: "Goes back to the logo from your Brand kit." },
  updateKit: { name: "Also update my Brand kit", text: "Saves this logo to the kit so new reels use it too." },

  // Timing
  frameLength: { name: (c) => `Show frame ${c.arg || c.frame || ""} for`, text: "How many seconds this frame stays on screen." },
  shorter: { name: "Shorter", text: "Half a second less." },
  longer: { name: "Longer", text: "Half a second more." },
  sameLength: { name: "Same length for all frames", text: "Every frame shows for the same time." },
  pace: { name: "Pace", text: "Sets every frame at once: relaxed, standard or fast." },
  speed: { name: "Speed", text: "How quickly one frame changes to the next." },
  sameTransition: { name: "Use for all frames", text: "Every frame changes with this transition." },

  // Timeline
  goToStart: { name: "Go to start", text: "Jumps back to the first frame." },
  prevFrame: { name: "Previous frame", text: "Shows the frame before this one.", keys: ["←"] },
  nextFrame: { name: "Next frame", text: "Shows the frame after this one.", keys: ["→"] },
  play: { name: "Play", text: "Plays the whole reel.", keys: ["Space"] },
  pause: { name: "Pause", text: "Stops on the current frame.", keys: ["Space"] },
  duplicate: { name: "Duplicate", text: (c) => `Adds a copy of ${frameOr(c)} right after it.` },
  addFrame: { name: "Add a frame", text: "Add photos, or a frame with only a colour.", match: ["frame", "add frame"] },
  frameBlock: { name: (c) => `Frame ${c.arg}`, text: "Click to edit this frame. Drag to change the order.", keys: ["←", "→"] },
  frameView: { name: (c) => `Frame ${c.arg}`, text: "Click to see this frame.", keys: ["←", "→"] },
  frameActions: { name: (c) => `Frame ${c.arg} actions`, text: "Duplicate, move, replace the photo or delete." },
  duration: { name: (c) => `Frame ${c.arg} length`, text: "How long this frame shows. Click to change it." },
  transition: { name: (c) => `Into frame ${c.arg}`, text: "How the reel changes into this frame. Click to change it." },
  offBrand: { name: "Off brand", text: "This frame uses a font or colour that is not in your Brand kit." },
  photoWarning: { name: "Photo needs attention", text: "This photo may look soft or be cut off in one of your sizes." },
  ownHeadline: { name: "Own headline style", text: "A purple dot marks a frame whose headline looks different from the rest." },
  ownSubline: { name: "Own subline style", text: "A teal dot marks a frame whose subline looks different from the rest." },
  moveLeft: { name: "Move left", text: "Plays this frame one place earlier." },
  moveRight: { name: "Move right", text: "Plays this frame one place later." },
  removePhoto: { name: "Remove photo", text: "Keeps the frame and its text, on the background only." },
  deleteFrame: { name: "Delete frame", text: "Removes the frame and its text. Undo brings it back.", keys: ["Delete"] },

  // Format
  platform: { name: (c) => c.label, text: "Picks the size that suits this place best." },
  formatSize: { name: (c) => c.label, text: "Make this your main size. You can still export the others." },

  // Export
  exportNow: { name: (c) => `Export ${c.arg || "files"}`, text: "Makes the files. Uses one export." },
  alsoExport: { name: (c) => `Also export ${c.arg}`, text: "Adapted automatically from your main size." },
  mainExport: { name: (c) => `Main size ${c.arg}`, text: "Always exported. This is the size you designed in." },
  customSize: { name: "Custom size", text: "Export at any width and height you type in." },
  exportPlatform: { name: (c) => c.label, text: "Turns on the sizes this place needs." },
  saveMp4: { name: "MP4 video", text: "Video with motion. Best for Reels, TikTok, Stories and ads." },
  saveGif: { name: "GIF", text: "Plays anywhere without a player, such as in email. No sound." },
  saveHtml5: { name: "HTML5 banner", text: "A .zip for ad networks. Business and Team plans." },
  quality: { name: "Quality", text: "Standard makes smaller files. High is smoother and sharper, with bigger files." },
  moreSizes: { name: "Export more sizes", text: "Go back to the settings and make more files." },
  cancelExport: { name: "Cancel export", text: "Stops now. An unfinished export is not counted." },
  thumbnail: { name: (c) => `Thumbnail: ${c.label.toLowerCase()}`, text: "The picture shown for this reel in lists and on the Directory." },
  loopForever: { name: "Loop forever", text: "The GIF starts again when it ends." },

  // Share
  download: { name: "Download", text: "Saves this file to your device." },
  downloadAll: { name: "Download all", text: "Saves every file from your newest export as one .zip." },
  shareDirectory: { name: "Share to the Directory", text: "Shows this reel on Aimanté and in the Gravity Pants Showcase and Examples." },
  thumbPhoto: { name: (c) => `Thumbnail: ${c.label.toLowerCase()}`, text: "The photo people see before the reel plays." },
} satisfies Record<string, Tip>;

export type TipKey = keyof typeof TIPS;

/** Names that carry a number or a value. The first captured group becomes `arg`. */
const PATTERNS: [RegExp, TipKey][] = [
  [/^smaller (.+)$/, "toolSmaller"],
  [/^larger (.+)$/, "toolLarger"],
  [/^font: /, "toolFont"],
  [/^colou?r #?[0-9a-z(),. ]+$/, "toolColour"],
  [/^show on: /, "toolShowOn"],
  [/^center photo at/, "centerPhoto"],
  [/^position on (.+)$/, "logoPosition"],
  [/^show frame (\d+) for$/, "frameLength"],
  [/^frame (\d+) actions$/, "frameActions"],
  [/^frame (\d+) duration/, "duration"],
  [/^transition into frame (\d+)/, "transition"],
  [/^photo from frame/, "panelPhoto"],
  [/^download all/, "downloadAll"],
  [/^download /, "download"],
  [/^slide \d+$/, "thumbnail"],
  [/^export (\d+ files?)$/, "exportNow"],
  [/^next: ?(.+)$/, "nextStep"],
  [/^photo \d+ · /, "fixText"],
  [/^suggest /, "suggest"],
];

const text = (t: Text | undefined, c: TipContext) => (typeof t === "function" ? t(c) : t);
const norm = (s: string) => s.replace(/\s+/g, " ").replace(/[…›]+$/, "").trim().toLowerCase();

const BY_NAME = new Map<string, TipKey>();
for (const [key, tip] of Object.entries(TIPS) as [TipKey, Tip][]) {
  for (const n of [typeof tip.name === "string" ? tip.name : null, ...(tip.match ?? [])]) {
    if (n && !BY_NAME.has(norm(n))) BY_NAME.set(norm(n), key);
  }
}

export type ResolvedTip = { key: string; name: string; text?: string | undefined; keys?: string[] | undefined };

export const isTipKey = (k: string | null | undefined): k is TipKey => !!k && Object.hasOwn(TIPS, k);

export function tipFor(key: TipKey, ctx: Partial<TipContext> = {}): ResolvedTip {
  const c: TipContext = { label: "", arg: "", ...ctx };
  const tip: Tip = TIPS[key];
  return { key, name: text(tip.name, c) ?? "", text: text(tip.text, c), keys: tip.keys };
}

/** The tip for an element's own name (aria-label or visible text), if the map has one. */
export function tipByName(label: string, ctx: Partial<TipContext> = {}): ResolvedTip | null {
  const n = norm(label);
  if (!n) return null;
  const key = BY_NAME.get(n);
  if (key) return tipFor(key, { ...ctx, label });
  for (const [re, k] of PATTERNS) {
    const m = re.exec(n);
    if (m) return tipFor(k, { ...ctx, label, arg: ctx.arg || m[1] || "" });
  }
  return null;
}

/* What the studio is showing now; steps set it so texts can name the frame and the size. */
const context: { frame?: number | undefined; size?: string | undefined; playing?: boolean | undefined } = {};
export const tipContext = () => context;
export const TIPS_HIDE_EVENT = "gp-tips-hide";
export function useTipContext(next: { frame?: number | undefined; size?: string | undefined; playing?: boolean | undefined }) {
  const { frame, size, playing } = next;
  useEffect(() => {
    if (frame !== undefined) context.frame = frame;
    if (size !== undefined) context.size = size;
    if (playing !== undefined) {
      context.playing = playing;
      if (playing) window.dispatchEvent(new Event(TIPS_HIDE_EVENT));
    }
  }, [frame, size, playing]);
  useEffect(() => () => { if (playing !== undefined) context.playing = false; }, [playing]);
}

/* On / off, saved per browser for now. */
export const TIPS_KEY = "gp-tooltips";
const CHANGE = "gp-tooltips-change";
export function tipsEnabled() {
  try { return localStorage.getItem(TIPS_KEY) !== "off"; } catch { return true; }
}
export function setTipsEnabled(on: boolean) {
  try { localStorage.setItem(TIPS_KEY, on ? "on" : "off"); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(CHANGE));
}
function subscribe(cb: () => void) {
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(CHANGE, cb); window.removeEventListener("storage", cb); };
}
export const useTipsEnabled = () => useSyncExternalStore(subscribe, tipsEnabled, () => true);

/** Keyboard shortcuts listed under Help. */
export const SHORTCUTS: { label: string; keys: string[] }[] = [
  { label: "Play or pause", keys: ["Space"] },
  { label: "Previous or next frame", keys: ["←", "→"] },
  { label: "Undo", keys: [`${MOD}Z`] },
  { label: "Redo", keys: isMac ? ["⇧⌘Z"] : ["Ctrl", "Shift", "Z"] },
  { label: "Collapse or show the panel", keys: ["\\"] },
  { label: "Text bigger or smaller", keys: [isMac ? "⌥↑" : "Alt ↑", isMac ? "⌥↓" : "Alt ↓"] },
  { label: "Delete the frame", keys: ["Delete"] },
];
