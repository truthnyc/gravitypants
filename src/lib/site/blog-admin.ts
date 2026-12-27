import { z } from "zod";
import { POSTS, type BlogPost } from "./blog";
import { blogVisualSchema, type BlogVisualSources } from './blog-visuals';

export const blogDocSchema = z.object({
  title: z.string().trim().min(1, "Add an article title.").max(180),
  slug: z.string().trim().min(1).max(160).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words separated by hyphens for the slug."),
  dek: z.string().trim().min(1, "Add a description.").max(500),
  seoTitle: z.string().trim().max(180),
  tag: z.string().trim().min(1).max(80),
  content: z.string().trim().min(1, "Add article content.").max(100000),
  visuals: z.array(blogVisualSchema).max(20).optional(),
});
export type BlogDoc = z.infer<typeof blogDocSchema>;
export const blogSaveSchema = z.object({ id: z.string().uuid().nullable(), updatedAt: z.string().nullable(), doc: blogDocSchema, reviewNotes: z.string().max(20000) });
export const blogActionSchema = z.object({ id: z.string().uuid(), updatedAt: z.string(), action: z.enum(["publish", "unpublish", "delete"]) });
export type BlogActionInput = z.infer<typeof blogActionSchema>;
export type BlogListRow = { id: string; title: string; slug: string; tag: string; updated_at: string; publishedAt: string | null };
export type BlogDraft = { id: string; doc: BlogDoc; reviewNotes: string; updatedAt: string; publishedAt: string | null; visualSources?: BlogVisualSources };
export const EMPTY_BLOG: BlogDoc = { title: "", slug: "", dek: "", seoTitle: "", tag: "How to", content: "" };
export const reservedBlogSlug = (slug: string) => POSTS.some((p) => p.slug === slug);
/** Published snapshots have an explicit whitelist: editorial notes never leave staff storage. */
export function publicationDoc(doc: BlogDoc): BlogDoc { return blogDocSchema.parse(doc); }
export function publicationPost(doc: BlogDoc, date: string): BlogPost {
  return { title: doc.title, slug: doc.slug, dek: doc.dek, seoTitle: doc.seoTitle || doc.title, tag: doc.tag,
    date: new Date(date).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
    minutes: Math.max(1, Math.ceil(doc.content.split(/\s+/).length / 200)), body: [], markdown: doc.content, ...(doc.visuals ? { visuals: doc.visuals } : {}) };
}
