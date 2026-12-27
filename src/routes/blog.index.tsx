import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";
import { publicBlogPage } from "@/lib/site/blog.functions";
import { Button } from "@/components/ui/button";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogCover } from "@/components/site/BlogVisual";
import { POSTS } from "@/lib/site/blog";
import { siteHead } from "@/lib/site/seo";

export const Route = createFileRoute("/blog/")({
  validateSearch: zodValidator(z.object({ page: fallback(z.number(), 1).default(1) })),
  loaderDeps: ({ search }) => ({ page: Math.max(1, Math.min(10000, Math.floor(search.page))) }),
  loader: ({ deps }) => publicBlogPage({ data: deps }),
  errorComponent: () => <SiteShell><p role="alert" className="p-8">Couldn't load the blog. Please try again.</p></SiteShell>,
  notFoundComponent: () => <SiteShell><p className="p-8">Page not found.</p></SiteShell>,
  head: () => siteHead({ path: "/blog", title: "Blog — Gravity Pants", description: "Notes on making video ads from photos: craft, product thinking and why feeds reward movement." }),
  component: BlogIndexPage,
});

function BlogIndexPage() {
  const { posts, total } = Route.useLoaderData();
  const page = Math.max(1, Math.floor(Route.useSearch().page));
  const shown = page === 1 ? [...posts, ...POSTS] : posts;
  const featured = shown[0];
  const rest = shown.slice(1);
  return (
    <SiteShell>
      <section className="mx-auto max-w-[1248px] px-5 pb-14 pt-16 md:px-8 md:pt-24 lg:px-16 xl:px-24">
        <p className="text-[15px] font-semibold text-site-eyebrow">Blog</p>
        <h1 className="mt-3 max-w-[720px] text-[40px] font-semibold leading-[1.05] tracking-[-0.03em] text-site-ink md:text-[64px] md:tracking-[-0.035em]">Notes from the studio.</h1>
        <p className="mt-5 max-w-[620px] text-[17px] leading-[1.45] text-site-secondary md:text-[21px]">Simple advice about choosing photos, adding movement and making ads people understand quickly.</p>
      </section>

      <section className="mx-auto max-w-[1248px] px-5 pb-24 md:px-8 lg:px-16 xl:px-24">
        {featured && <Link to="/blog/$slug" params={{ slug: featured.slug }} className="block rounded-[24px] bg-site-panel p-8 transition-colors hover:bg-site-innerPanel md:p-14">
          <BlogCover index={0} src={featured.cover} className="mb-8 aspect-[21/9]" />
          <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-site-eyebrow">{featured.tag}</p>
          <h2 className="mt-4 max-w-[720px] text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] text-site-ink md:text-[44px] md:tracking-[-0.03em]">{featured.title}</h2>
          <p className="mt-4 max-w-[560px] text-[17px] leading-[1.5] text-site-secondary">{featured.dek}</p>
          <p className="mt-6 text-[14px] text-site-muted">{featured.date} · {featured.minutes} min read</p>
        </Link>}

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {rest.map((post, i) => (
            <Link key={post.slug} to="/blog/$slug" params={{ slug: post.slug }} className="block rounded-[24px] bg-site-panel p-6 transition-colors hover:bg-site-innerPanel md:p-8">
              <BlogCover index={i + 1} src={post.cover} className="mb-6 aspect-[16/9]" />
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-site-eyebrow">{post.tag}</p>
              <h3 className="mt-3 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-site-ink">{post.title}</h3>
              <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{post.dek}</p>
              <p className="mt-5 text-[14px] text-site-muted">{post.date} · {post.minutes} min read</p>
            </Link>
          ))}
        </div>
        <div className="mt-6 flex gap-3">{page > 1 && <Button asChild variant="siteSecondary"><Link to="/blog" search={{ page: page - 1 }}>Previous</Link></Button>}{page * 12 < total && <Button asChild variant="siteSecondary"><Link to="/blog" search={{ page: page + 1 }}>Next</Link></Button>}</div>
      </section>
    </SiteShell>
  );
}
