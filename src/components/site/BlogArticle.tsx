import { BlogMarkdown } from './BlogMarkdown';
import { articleSections, type BlogArticleVisual, type BlogVisualSources } from '@/lib/site/blog-visuals';

export function BlogArticle({ content, visuals = [], sources = {} }: { content: string; visuals?: BlogArticleVisual[]; sources?: BlogVisualSources }) {
  return <>{articleSections(content, visuals).map((section, i) => <section key={i}>
    {section.markdown && <BlogMarkdown content={section.markdown} />}
    {section.figures.map((v) => <figure key={v.id} className="my-8 min-w-0 overflow-hidden rounded-sm border border-border bg-site-panel">
      {sources[v.source] ? <img src={sources[v.source]} alt={v.alt} width={v.width} height={v.height} loading="lazy" decoding="async" className="mx-auto block h-auto max-h-[680px] w-full object-contain" /> : <p role="status" className="p-4 text-[14px] text-site-secondary">Image unavailable. {v.alt}</p>}
      {v.caption && <figcaption className="break-words px-4 py-3 text-[14px] leading-relaxed text-site-secondary">{v.caption}</figcaption>}
    </figure>)}
  </section>)}</>;
}