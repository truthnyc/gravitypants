import { publicClient } from "./reels.server";
import { blogDocSchema, publicationPost } from "./blog-admin";
import { resolveBlogVisuals } from './blog-visuals.server';

export async function publishedBlogPage(page: number) {
  const db = publicClient();
  const offset = (Math.max(1, Math.min(10000, Math.floor(page))) - 1) * 12;
  const { data, error, count } = await db.from("blog_publications").select("doc,published_at", { count: "exact" }).order("published_at", { ascending: false }).order("id").range(offset, offset + 11);
  if (error) throw new Error("Couldn't load the blog. Try again.");
  return { posts: (data ?? []).map((r) => publicationPost(blogDocSchema.parse(r.doc), r.published_at)), total: count ?? 0 };
}
export async function publishedBlogPost(slug: string) {
  const { data, error } = await publicClient().from("blog_publications").select("doc,published_at").eq("doc->>slug", slug).maybeSingle();
  if (error) throw new Error("Couldn't load this article. Try again.");
  if (!data) return null;
  const doc = blogDocSchema.parse(data.doc);
  return { ...publicationPost(doc, data.published_at), visualSources: await resolveBlogVisuals(doc.visuals ?? []) };
}
export async function publishedBlogSitemap() {
  const db = publicClient();
  const rows: { slug: string; date: string }[] = [];
  for (let offset = 0; ; ) {
    const { data, error } = await db.from("blog_publications").select("doc->>slug,published_at").order("id").range(offset, offset + 249);
    if (error) throw new Error("Couldn't load published blog links.");
    if (!data?.length) break;
    for (const r of data) rows.push({ slug: String(r.slug), date: r.published_at.slice(0, 10) });
    offset += data.length;
  }
  return rows;
}
