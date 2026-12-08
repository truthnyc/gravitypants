import { EXPORT_PACKS, PLANS, REFERRAL_NOTE, TRIAL } from "./plans-config";
import { MAIN_SIZES } from "./main-size";

export const TRIAL_ANSWER = `No time limit and no card. You get ${TRIAL.exports} exports: the first without a watermark, then ${TRIAL.exports - TRIAL.cleanExports} more with a small Gravity Pants mark. AI product-link drafts and headline and subline suggestions need a paid plan.`;
const team = PLANS.find((p) => p.id === "team");
const sizes = MAIN_SIZES.map((s) => s.format).join(", ");

export type GuideLink = { label: string; to: "/app/new" | "/app/reels" | "/app/templates" | "/app/brand" | "/app/account/members" | "/app/results" | "/app/account/billing"; search?: { tab: string } };
export type GuideSectionData = {
  id: string; title: string; shortTitle: string; steps: readonly string[]; tip: string;
  illustration: "start" | "create" | "edit" | "templates" | "brand" | "export" | "share" | "team" | "stats" | "directory" | "shopify" | "billing" | "support";
  imageDescription: string; link?: GuideLink; comingSoon?: boolean; support?: boolean;
};

export const GUIDE_SECTIONS: readonly GuideSectionData[] = [
  { id: "before-you-start", title: "Before you start", shortTitle: "Before you start", illustration: "start",
    steps: ["Gravity Pants turns still photos into short video ads (MP4) and animated GIFs. Bring your own photos; you can add words and a logo as you go.", TRIAL_ANSWER, "Choose clear photos with a little space around the subject. Three to five is a good place to start."],
    tip: "Your reels and brand kit stay saved when your Free exports run out. You can keep editing before choosing a plan.",
    imageDescription: "Three illustrated photos become a short reel, with one clean trial export and two marked exports.", link: { label: "Start a reel", to: "/app/new" } },
  { id: "first-reel", title: "Make your first reel", shortTitle: "Your first reel", illustration: "create",
    steps: [`Open New reel. Format comes first: pick your main size from ${sizes}. Portrait 4:5 is selected to begin with.`, "Choose a template and brand kit if you want them, then choose Next: Photos.", "Add three to five photos and drag them into the order you want. Each photo becomes a frame; choose Next to open Edit."],
    tip: "Your main size is the shape you design in. The other sizes adapt from it automatically. You can add other shapes, including custom dimensions, when you export.",
    imageDescription: "Five format choices lead to an ordered strip of three photos.", link: { label: "Start a reel", to: "/app/new" } },
  { id: "edit", title: "Edit your reel", shortTitle: "Edit", illustration: "edit",
    steps: ["Choose a frame in the rail, then select the photo, headline, subline or logo in the preview. The Inspector opens the matching controls.", "Use Photo, Text and Logo to adjust framing, movement, words, fonts, colours and logo placement. Check whether your change applies to one frame or all frames.", "On a paid plan, click Suggest headline or Suggest subline under the text box to get three short options written from the photo and your brand. Add a direction such as holiday or playful if you like, then click an option to use it, or More options for a new set. Undo works as usual.", "Use the frame’s timing and transition controls to change its length and how it leads into the next frame. Play the reel to check the pace.", "Design in your main size and the other sizes adapt automatically: words, logo and photo framing are rearranged to suit each shape, so nothing is cut off. Use Preview as to check a size; it shows Auto or Custom.", "To adjust one size by hand, preview it and choose Customize this size, or just edit it. That size then keeps its own layout. Choose Reset to auto to have it follow your main size again.", "Use Undo if a change does not work. Changes save automatically. On your phone, choose a frame and open its controls below the preview."],
    tip: "Preview as only changes what you are looking at. Make main size makes the size you are previewing the one you design in; Auto sizes then follow it, and Custom sizes stay as you left them. Words, timing and movement are always shared by every size.",
    imageDescription: "A reel preview beside Photo, Text and Logo controls, with a frame rail and timing marks below.", link: { label: "Open Reels", to: "/app/reels" } },
  { id: "templates", title: "Start from a template", shortTitle: "Templates", illustration: "templates",
    steps: ["Open Templates and preview a style before choosing it.", "Add your photos and replace the words. You can still change the layout, colours and movement in Edit.", "For a reel made from a reusable kit, choose Make another from this kit to begin another version with its words filled in. Add fresh photos."],
    tip: "Make another carries over words, not photos. It is available for reusable kits, not every template.",
    imageDescription: "Three template previews share a layout while showing different photo shapes.", link: { label: "Open Templates", to: "/app/templates" } },
  { id: "brand-kit", title: "Set up your brand kit", shortTitle: "Brand kit", illustration: "brand",
    steps: ["Open Brand kit and create or edit a kit. Add a logo for light photos and a second version for dark photos if you have one.", "Choose your brand colours and Google fonts for headlines and sublines. Save the kit; settings that save automatically show Saved.", "Choose the kit when starting a reel. In Edit, use Logo to choose its version, placement and visibility on each frame."],
    tip: "A white version of your logo is usually easier to read on a dark photo. Check it on each frame rather than relying on one background.",
    imageDescription: "Light and dark logo samples above brand colour swatches and headline and subline font samples.", link: { label: "Open Brand kit", to: "/app/brand" } },
  { id: "export", title: "Export your files", shortTitle: "Export", illustration: "export",
    steps: ["Open a reel from Reels and choose Export. Keep the main size and add any other sizes you need. Open Custom Size for your own dimensions.", "Choose MP4 for places that play video, or GIF for email and other places that accept animated images. You can choose both.", "Check crop warnings, quality and the estimated file size. Export, then download your files individually or together.", "Find finished files in Exports for 30 days. Deleting a download does not give an export back to your plan."],
    tip: "One export can produce several sizes and file types. For a smaller GIF, try the Small file or Balanced setting; the estimate is a guide, not an exact final size.",
    imageDescription: "An export card lists an MP4 and GIF with sizes, an approximate file estimate and download symbols.", link: { label: "Exports", to: "/app/reels", search: { tab: "exports" } } },
  { id: "share", title: "Share your reel", shortTitle: "Share", illustration: "share",
    steps: ["Download your exported MP4 or GIF to use in your own posts, website or email. Downloading does not publish it anywhere.", "If you want to submit a reel to the Directory, open Share after Export and turn on the optional sharing control. A new reel stays private unless you choose to share it.", "Add the brand details and reel description, read the permission terms and submit. Your first submission needs review before it goes live."],
    tip: "The Share step is optional. It does not post directly to Instagram or another social account.",
    imageDescription: "A downloaded reel beside a separate, initially off sharing switch.", link: { label: "Open Reels", to: "/app/reels" } },
  { id: "team", title: "Work with your team", shortTitle: "Team", illustration: "team",
    steps: [`On the Team plan, you and up to ${(team?.seats ?? 5) - 1} teammates share brand kits, templates and ${team?.monthlyExports ?? 150} exports a month.`, "As a workspace owner or admin, open Account → Team to invite someone by email and choose their role.", "Use the workspace switcher in the header or phone menu to move between workspaces. Check the selected workspace before making changes."],
    tip: "Team invitations and billing changes belong to workspace owners and admins. Shared exports are one allowance for the workspace, not one allowance per person.",
    imageDescription: "Five team members connected to one workspace with shared brand kit and template symbols.", link: { label: "Open Team", to: "/app/account/members" } },
  { id: "stats", title: "Read your results", shortTitle: "Organic results", illustration: "stats",
    steps: ["Open Results on a Business or Team plan.", "Choose a date range and compare views, saves and website clicks for your reels on Aimanté and Gravity Pants.", "Look at which reels and moods bring people to your website. If there is no activity yet, come back after shoppers have seen your published reels."],
    tip: "These are not Instagram statistics. Estimated revenue is a calculation from clicks and your assumptions, not a record of actual sales.",
    imageDescription: "A small chart and separate view, save and website-click counters.", link: { label: "Open Results", to: "/app/results", search: { tab: "organic" } } },
  { id: "aimante", title: "Aimanté directory", shortTitle: "Aimanté", illustration: "directory",
    steps: ["Aimanté brings brand reels together in a browsable directory, where shoppers find brands by category and mood.", "If we invited you with a free reel, open View & approve my reel in the email, check your details, tick the photo permission line and choose Approve my reel. Nothing goes live until you approve it.", "After approving, choose Add this reel to your Shopify store, or Not on Shopify? Download or embed it. Sign in or create an account with the same email the invitation was sent to, and a copy of the reel is saved in your own account.", "On Shopify: connect your store, search your products, pick one or more and choose Add. Each product shows Added or Didn't work, with Try again. Not on Shopify: download the MP4, or copy the embed code for your website once your reel is live on Aimanté."],
    tip: "Your copy of the invited reel is free: it does not use your exports, referral credits or add a watermark. The reel on Aimanté stays as it is.",
    imageDescription: "An illustrated directory with three reel tiles and brand caption lines.", link: { label: "Open Reels", to: "/app/reels" } },
  { id: "shopify", title: "Shopify", shortTitle: "Shopify", illustration: "shopify",
    steps: ["Open Gravity Pants from your Shopify admin. The app runs inside Shopify, so you never upload photos by hand.", "Choose Make a reel and pick up to 10 products. Their photos, names and prices fill the reel for you.", "Edit the words, template, photos and style, then play the preview to check it.", "Export MP4 for product pages and ads, or GIF for email. Each export opens as a download link.", "Under the export, tick the products and choose Add to product pages to put the video on those product pages. Shopify takes a few minutes to process it."],
    tip: "The plan is billed through Shopify, and Free plan exports carry a small watermark. You can also make a reel here with your own photos without connecting a store.",
    imageDescription: "Product photo tiles lead into a vertical reel preview." },
  { id: "billing", title: "Plans and billing", shortTitle: "Plans & billing", illustration: "billing",
    steps: ["Open Account → Billing to see your plan and remaining exports. The Free plan has no time limit; its included exports do not reset each month.", `${PLANS.map((p) => `${p.name} includes ${p.monthlyExports}`).join(", ")} exports a month. Choose a plan when you need to keep exporting.`, `Need more exports? On a paid plan, top-ups come in packs of ${EXPORT_PACKS.map((p) => p.exports).join(", ")} and never expire.`, `${REFERRAL_NOTE} Copy your link from Account → Billing — the same card shows your credits and the friends who joined. The reward lands when your friend's first export finishes.`, "Workspace owners and admins can change billing. If you already have a billing account, use Manage billing to update payment details or cancel."],
    tip: "The remaining count belongs to the selected workspace and its billing coverage. Check which workspace you are in before changing a plan.",
    imageDescription: "A plan summary with an exports-used meter and separate extra-export balance.", link: { label: "Open Billing", to: "/app/account/billing" } },
  { id: "support", title: "Troubleshooting and support", shortTitle: "Support", illustration: "support", support: true,
    steps: ["If a photo will not upload, try a JPG or PNG and check your connection. If a crop or line of text looks wrong, open that frame in Edit and adjust its position or size.", "If fonts fail to load, use Retry loading fonts on Export. Wait for the font to load rather than exporting with a different-looking substitute.", "For a large GIF, reduce its quality preset or dimensions. If exports are blocked, check the remaining count and billing status in Account → Billing.", "Still stuck? Contact support with what happened and, if helpful, a screenshot. You do not need to leave the tutorial."],
    tip: "Include the reel name and the point where the problem happened. Never include your password or payment details.",
    imageDescription: "A support message with a screenshot attachment and a reply symbol." },
];

export const HELP_FAQ = [
  ["How do I create a reel from a product link?", "On a paid plan, open New reel, choose your size and brand kit, then paste a product-page link. Review What we understood before writing drafts: keep or remove facts and photos, edit what makes it different and add a must-say line. Make three drafts, then choose a story to open in the editor. Each uses a different template matched to its slide count and your selected brand kit. Check the result before exporting or sharing. If a website blocks reading, start with your own photos instead."],
  ["How do I make a reel?", "On Reels, start a new reel. Choose a main size, add your photos, then edit the words and logo before exporting."],
  ["Do I have to fix every size myself?", "No. You design in your main size and every other size adapts automatically, with the words, logo and photo rearranged for that shape. To change one size by hand, preview it and choose Customize this size. Reset to auto makes it follow your main size again."],
  ["Can I put my Aimanté invitation reel on my own store?", "Yes. After you approve the reel from your invitation, choose Add this reel to your Shopify store to connect your store and add it as a video on the products you pick, or choose Download or embed it to get the MP4 and embed code for your website. Sign in with the email the invitation was sent to. This copy is free and never uses your exports."],
  ["What does the Free plan include?", TRIAL_ANSWER],
  ["Can the AI write my words?", "Yes, on paid plans. In Headline or Subline, click Suggest and pick one of three options. The Free plan does not include AI suggestions."],
  ["How long are my files kept?", "Finished exports stay under Exports for 30 days."],
  ["How do I change or cancel my plan?", "Go to Account → Billing and choose Manage billing."],
  ["Can I share with my team?", `On the Team plan, you and up to ${(team?.seats ?? 5) - 1} teammates share brand kits, templates and ${team?.monthlyExports ?? 150} exports a month.`],
] as const;