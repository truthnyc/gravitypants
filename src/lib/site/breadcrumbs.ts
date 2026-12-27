export type Crumb = { label: string; to: string };

const PUBLIC_LABELS: Record<string, string> = {
  pricing: "Pricing", features: "Features", "how-it-works": "How it works",
  examples: "Examples", showcase: "Showcase", blog: "Blog", reels: "Reels",
  about: "About", contact: "Contact", help: "Help", privacy: "Privacy policy",
  terms: "Terms of service", "meta-ads": "Meta Ads", "google-ads": "Google Ads",
  connect: "Connect an AI assistant", referrals: "Referrals", directory: "Directory",
  brands: "Brands", guides: "Guides", join: "For brands",
};
const ADMIN_LABELS: Record<string, string> = {
  analytics: "Analytics", marketing: "Marketing Hub", clients: "Clients",
  onboarding: "Client onboarding", "business-legacy": "Business (legacy)",
  "shopify-stores": "Shopify stores", templates: "Templates", blog: "Blog drafts",
  published: "Published reels", reels: "Website Reels", instagram: "Instagram feed",
  directory: "Directory", "brand-applications": "Brand requests", support: "Client messages",
  "directory-settings": "Directory settings", moods: "Moods", categories: "Categories",
  guides: "Guides", homepage: "Homepage", newsletter: "Newsletter", exports: "Exports",
  admins: "Admins", audit: "Audit Log",
};
const readable = (part: string) => {
  const text = part.replace(/-/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Only real parent pages become links; identifiers are never displayed as labels. */
export function breadcrumbTrail(pathname: string, area: "public" | "admin", title?: string, aimante = false): Crumb[] {
  const path = pathname.replace(/\/+$/, "") || "/";
  const parts = path.split("/").filter(Boolean);
  if (area === "admin") {
    if (path === "/admin" || parts[0] !== "admin") return [];
    const section = parts[1]!;
    const crumbs: Crumb[] = [{ label: "Admin", to: "/admin" }, { label: ADMIN_LABELS[section] ?? readable(section), to: `/admin/${section}` }];
    if (parts.length > 2) {
      const label = title || (parts[2] === "new" ? "New" : section === "blog" ? "Review article" : section === "templates" ? "Edit template" : section === "clients" ? "Client details" : "Details");
      crumbs.push({ label, to: path });
    }
    return crumbs;
  }
  if (path === "/" || (aimante && path === "/directory") || ["app", "admin", "shopify", "api", "embed", "signin", "signup", "welcome", "reset-password", "forgot-password"].includes(parts[0] ?? "")) return [];
  const crumbs: Crumb[] = [{ label: "Home", to: aimante ? "/directory" : "/" }];
  if (parts[0] === "aimante") parts.shift();
  const section = parts[0] ?? "";
  if (parts.length > 1 && ["blog", "reels", "directory", "guides"].includes(section)) {
    const parent = section === "guides" ? "/aimante/guides" : `/${section}`;
    if (!(aimante && section === "directory")) crumbs.push({ label: PUBLIC_LABELS[section]!, to: parent });
    crumbs.push({ label: title || (section === "blog" ? "Article" : section === "guides" ? "Guide" : section === "directory" ? "Brand" : "Reel"), to: path });
  } else {
    const last = parts.at(-1) ?? "";
    crumbs.push({ label: PUBLIC_LABELS[last] ?? title ?? readable(last), to: path });
  }
  return crumbs;
}