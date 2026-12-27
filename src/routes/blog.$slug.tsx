import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { publicBlogPost } from "@/lib/site/blog.functions";
import { BlogArticle } from "@/components/site/BlogArticle";
import { SiteShell } from "@/components/site/SiteShell";
import { BlogVisual } from "@/components/site/BlogVisual";
import { SearchPageLinks, relatedLabel } from "@/components/site/SearchPage";
import { POSTS, postBySlug } from "@/lib/site/blog";
import { SITE_ORIGIN, siteHead } from "@/lib/site/seo";
import { PAGE_METADATA } from "@/lib/site/page-metadata";


export const Route = createFileRoute("/blog/$slug")({
  loader: async ({ params }) => {
    const post = postBySlug(params.slug) ?? await publicBlogPost({ data: { slug: params.slug } });
    if (!post) throw notFound();
    return { post };
  },
  errorComponent: () => <SiteShell><p role="alert" className="p-8">Couldn't load this article. Please try again.</p></SiteShell>,
  notFoundComponent: () => <SiteShell><div className="p-8"><h1 className="text-[28px] font-semibold">Article not found</h1><Link to="/blog">All posts</Link></div></SiteShell>,
  head: ({ loaderData, params }) => {
    if (!loaderData) {
      return { meta: [{ title: "Not found" }, { name: "robots", content: "noindex" }] };
    }
    const post = loaderData.post;
    const url = `${SITE_ORIGIN}/blog/${params.slug}`;
    const description = PAGE_METADATA[`/blog/${params.slug}`]?.description ?? post.dek;
    const cover = post.cover?.startsWith("https://") ? post.cover : undefined;
    const head = siteHead({
      path: `/blog/${params.slug}`,
      title: post.seoTitle ? `${post.seoTitle} — Gravity Pants` : `${post.title} — Gravity Pants Blog`,
      description,
      ogType: "article",
    });
    const published = new Date(post.date);
    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        description,
        ...(Number.isNaN(published.getTime()) ? {} : { datePublished: published.toISOString().slice(0, 10) }),
        author: { "@type": "Organization", name: "Gravity Pants", url: `${SITE_ORIGIN}/` },
        publisher: { "@type": "Organization", name: "Gravity Pants", logo: { "@type": "ImageObject", url: `${SITE_ORIGIN}/apple-touch-icon.png` } },
        mainEntityOfPage: url,
        ...(cover ? { image: cover } : {}),
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_ORIGIN}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ];
    return { ...head, meta: cover ? [...(head.meta ?? []).filter((meta) => !("property" in meta && meta.property === "og:image") && !("name" in meta && meta.name === "twitter:image")), { property: "og:image", content: cover }, { name: "twitter:image", content: cover }] : head.meta, scripts: [...head.scripts, ...jsonLd.map((d) => ({ type: "application/ld+json", children: JSON.stringify(d) }))] };
  },

  component: BlogPostPage,
});

function BlogPostPage() {
  const { post } = Route.useLoaderData();
  const others = POSTS.filter((p) => p.slug !== post.slug).slice(0, 2);
  return (
    <SiteShell>
      <article className="mx-auto max-w-[760px] px-5 pb-20 pt-16 md:pt-24">
        <Link to="/blog" className="text-[15px] font-medium text-site-primary">← All posts</Link>
        <p className="mt-8 text-[13px] font-semibold uppercase tracking-[0.08em] text-site-eyebrow">{post.tag}</p>
        <h1 className="mt-3 text-[36px] font-semibold leading-[1.08] tracking-[-0.03em] text-site-ink md:text-[52px] md:tracking-[-0.035em]">{post.title}</h1>
        <p className="mt-4 text-[15px] text-site-muted">{post.date} · {post.minutes} min read</p>
        {post.markdown && <BlogArticle content={post.markdown} visuals={post.visuals ?? []} sources={post.visualSources ?? {}} />}
        {post.body.map((block, i) => (
          <section key={i} className="mt-8">
            {block.h && <h2 className="text-[24px] font-semibold tracking-[-0.02em] text-site-ink">{block.h}</h2>}
            <div className={block.h ? "mt-3" : ""}>
              {block.p.map((paragraph, j) => (
                <p key={j} className="mt-4 text-[17px] leading-[1.6] text-site-secondary first:mt-0">{paragraph}</p>
              ))}
            </div>
            {block.visual && <BlogVisual kind={block.visual} />}
          </section>
        ))}
        {post.pages?.length ? (
          <aside className="mt-12 rounded-lg bg-site-panel p-6">
            <p className="text-[17px] font-semibold text-site-ink">Make yours with Gravity Pants</p>
            <ul className="mt-3 space-y-2">
              {post.pages.map((p) => <li key={p}><a href={p} data-cta={`blog-${post.slug}-page-${p.replace(/\W+/g, "-").replace(/^-|-$/g, "")}`} className="text-[17px] text-site-primary hover:underline">{relatedLabel(p)}</a></li>)}
            </ul>
          </aside>
        ) : null}
        {post.slug === "how-to-turn-photos-into-a-video" && <SearchPageLinks className="mt-12" paths={["/instagram-reels-from-photos", "/tiktok-video-from-photos", "/product-video-maker"]} />}
      </article>

      <section className="mx-auto w-full max-w-[1248px] px-5 pb-24 md:px-8 lg:px-16 xl:px-24">
        <h2 className="text-[28px] font-semibold tracking-[-0.02em] text-site-ink md:text-[40px]">Keep reading</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          {others.map((p) => (
            <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="block rounded-[24px] bg-site-panel p-6 transition-colors hover:bg-site-innerPanel md:p-8">
              <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-site-eyebrow">{p.tag}</p>
              <h3 className="mt-3 text-[20px] font-semibold leading-[1.2] tracking-[-0.01em] text-site-ink">{p.title}</h3>
              <p className="mt-2 text-[15px] leading-[1.5] text-site-secondary">{p.dek}</p>
              <p className="mt-5 text-[14px] text-site-muted">{p.date} · {p.minutes} min read</p>
            </Link>
          ))}
        </div>
      </section>
    </SiteShell>
  );
}
