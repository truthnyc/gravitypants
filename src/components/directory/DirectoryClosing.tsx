import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { listNewBrands } from "@/lib/directory/directory.functions";

/** Two closing bands above the footer: the brand invitation, then newest approved brands. */
export function DirectoryClosing() {
  const q = useQuery({ queryKey: ["directory-new-brands"], queryFn: () => listNewBrands(), staleTime: 300_000 });
  const brands = q.data ?? [];
  return (
    <div className="mt-16">
      <section aria-labelledby="for-brands" className="pb-16">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-6 px-6 py-14 md:px-10">
          <div className="max-w-[720px]">
            <h2 id="for-brands" className="text-[30px] font-semibold tracking-[-0.03em] text-ap-ink md:text-[40px]">Your brand, discovered by mood.</h2>
            <p className="mt-2 text-[17px] leading-[1.5] text-ap-muted">Aimanté puts your reels in front of people searching for exactly the feeling you make.</p>
          </div>
          <Link to="/aimante/join" hash="apply" data-cta="apply-to-join" className="inline-flex h-12 items-center rounded-lg bg-ap-blue px-6 text-[16px] font-medium text-ap-card hover:bg-ap-blue-hover">Apply to join</Link>
        </div>
      </section>
      {brands.length > 0 && (
        <section aria-labelledby="new-brands" className="bg-ap-panel">
          <div className="mx-auto max-w-[1280px] px-6 py-14 md:px-10">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="new-brands" className="text-[28px] font-semibold tracking-[-0.02em] text-ap-ink md:text-[34px]">New on Aimanté</h2>
                <p className="mt-1 text-[16px] text-ap-muted">Independent brands that just joined the directory.</p>
              </div>
              <Link to="/aimante/brands" className="text-[16px] text-ap-blue hover:underline">See all brands →</Link>
            </div>
            <ul className="mt-8 grid grid-cols-2 gap-5 sm:grid-cols-4 lg:grid-cols-8">
              {brands.map((b) => (
                <li key={b.id}>
                  <Link to="/directory/$slug" params={{ slug: b.slug }} className="group block">
                    <span className="grid h-20 w-20 place-items-center overflow-hidden rounded-[4px] bg-ap-card">
                      {b.logo ? <img src={b.logo} alt={`${b.name} logo`} loading="lazy" className="size-full object-contain" /> : <span className="text-[28px] font-semibold text-ap-muted">{b.name.charAt(0)}</span>}
                    </span>
                    <span className="mt-3 line-clamp-2 min-h-[33px] text-[12px] font-semibold leading-snug text-ap-ink group-hover:text-ap-blue">{b.name}</span>
                    <span className="mt-1 block text-[9px] text-ap-muted">{b.category}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
