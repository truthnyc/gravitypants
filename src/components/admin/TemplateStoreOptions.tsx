import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { adminTemplateStores } from "@/lib/stillframe/admin-templates.functions";
import { Checkbox } from "@/components/ui/checkbox";

export function TemplateStoreOptions({ selected, onChange }: { selected: string[]; onChange: (stores: string[]) => void }) {
  const list = useServerFn(adminTemplateStores);
  const { data, error, isLoading, refetch } = useQuery({ queryKey: ["admin", "template-stores"], queryFn: () => list() });
  if (isLoading) return <p className="py-2 text-sm text-secondary-text">Loading Shopify stores…</p>;
  if (error) return <p role="alert" className="py-2 text-sm text-secondary-text">Couldn't load Shopify stores. <button type="button" className="text-link" onClick={() => void refetch()}>Try again</button></p>;
  const stores = data ?? [];
  const missing = selected.filter((shop) => !stores.some((s) => s.shop_domain === shop));
  return <div className="mt-2 max-h-44 space-y-1 overflow-y-auto">
    {!stores.length && <p className="text-sm text-secondary-text">No connected Shopify stores yet.</p>}
    {[...stores.map((s) => ({ shop: s.shop_domain, name: s.display_host || s.shop_domain, missing: false })), ...missing.map((shop) => ({ shop, name: shop, missing: true }))].map((s) =>
      <label key={s.shop} className="flex min-h-11 items-center gap-2 text-sm">
        <Checkbox checked={selected.includes(s.shop)} onCheckedChange={(v) => onChange(v ? [...selected, s.shop] : selected.filter((shop) => shop !== s.shop))} />
        <span className="min-w-0 break-all">{s.name}{s.name !== s.shop && <span className="block text-xs text-secondary-text">{s.shop}</span>}{s.missing && <span className="block text-xs text-destructive">Not connected — remove before publishing</span>}</span>
      </label>)}
  </div>;
}