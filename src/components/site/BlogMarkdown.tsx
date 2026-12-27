import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Raw HTML and remote images are not rendered; links keep Markdown's safe URL transform. */
export function BlogMarkdown({ content }: { content: string }) {
  return <div className="min-w-0 break-words text-[17px] leading-relaxed text-site-secondary [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-[24px] [&_h2]:font-semibold [&_h2]:text-site-ink [&_h3]:mt-6 [&_h3]:font-semibold [&_p]:my-4 [&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-2 [&_strong]:font-semibold [&_strong]:text-site-ink [&_a]:text-site-primary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_table]:w-full [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_pre]:overflow-x-auto">
    <Markdown remarkPlugins={[remarkGfm]} skipHtml disallowedElements={["img"]} components={{ a: ({ children, href }) => <a href={href} rel="noopener noreferrer">{children}</a>, input: ({ checked }) => <input type="checkbox" checked={checked ?? false} disabled aria-label={checked ? "Completed checklist item" : "Checklist item"} /> }}>{content}</Markdown>
  </div>;
}
