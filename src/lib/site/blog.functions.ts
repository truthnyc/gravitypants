import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const publicBlogPage = createServerFn({ method: "GET" }).inputValidator((d) => z.object({ page: z.number().int() }).parse(d)).handler(async ({ data }) => {
  const { publishedBlogPage } = await import("./blog.server");
  return publishedBlogPage(data.page);
});
export const publicBlogPost = createServerFn({ method: "GET" }).inputValidator((d) => z.object({ slug: z.string().max(160) }).parse(d)).handler(async ({ data }) => {
  const { publishedBlogPost } = await import("./blog.server");
  return publishedBlogPost(data.slug);
});
