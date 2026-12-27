import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from './AdminShell';
import { adminBlogReelExamples, adminBlogVisualSources, adminBlogVisualUpload } from '@/lib/stillframe/admin.functions';
import { BLOG_SCREENSHOTS, validateBlogImage, type BlogArticleVisual } from '@/lib/site/blog-visuals';
import { supabase } from '@/integrations/supabase/client';

export function useBlogVisualSources(visuals: BlogArticleVisual[]) {
  const get = useServerFn(adminBlogVisualSources);
  return useQuery({ queryKey: ['admin', 'blog', 'visual-sources', visuals.map((v) => v.source)], queryFn: () => get({ data: { visuals: visuals.map((v) => v.source) } }), enabled: !!visuals.length, staleTime: 240000 });
}

export function BlogVisualEditor({ articleId, content, visuals, onChange, disabled }: { articleId: string | null; content: string; visuals: BlogArticleVisual[]; onChange: (visuals: BlogArticleVisual[]) => void; disabled: boolean }) {
  const [selected, setSelected] = useState('guide:export'), [error, setError] = useState('');
  const list = useServerFn(adminBlogReelExamples), slot = useServerFn(adminBlogVisualUpload);
  const examples = useQuery({ queryKey: ['admin', 'blog', 'reel-examples'], queryFn: () => list() });
  const sources = useBlogVisualSources(visuals);
  const headings = [...content.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1] ?? '');
  const add = (source: string, width: number, height: number, alt: string) => onChange([...visuals, { id: crypto.randomUUID(), source, width, height, alt, caption: '', afterHeading: '' }]);
  const upload = useMutation({ mutationFn: async (file: File) => {
    if (!articleId) throw new Error('Save this draft before uploading an image.');
    validateBlogImage(file.type, file.size);
    const bitmap = await createImageBitmap(file);
    const width = bitmap.width, height = bitmap.height; bitmap.close();
    if (width > 12000 || height > 12000) throw new Error('Choose an image no larger than 12,000 pixels on either side.');
    const target = await slot({ data: { id: articleId, type: file.type as 'image/png' | 'image/jpeg' | 'image/webp', size: file.size } });
    const { error } = await supabase.storage.from('blog-visuals').uploadToSignedUrl(target.path, target.token, file, { contentType: file.type });
    if (error) throw new Error("Couldn't upload the screenshot. Try again.");
    return { source: `upload:${target.path}`, width, height };
  }, onSuccess: (result) => { add(result.source, result.width, result.height, ''); setError(''); }, onError: (e) => setError(e instanceof Error ? e.message : 'Image upload failed.') });
  const patch = (id: string, values: Partial<BlogArticleVisual>) => onChange(visuals.map((v) => v.id === id ? { ...v, ...values } : v));
  const move = (index: number, direction: number) => { const next = [...visuals]; const target = index + direction; if (target < 0 || target >= next.length) return; [next[index], next[target]] = [next[target]!, next[index]!]; onChange(next); };
  return <Card><h2 className="text-[18px] font-semibold">Article visuals</h2><p className="mt-2 text-[14px] text-secondary-text">Add real screenshots or a finished reel example. Uploaded images stay private until you publish this article. Crop account details before uploading.</p>
    <div className="my-4 flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 text-[14px]">Screenshot or sample<select aria-label="Screenshot or sample" value={selected} disabled={disabled || upload.isPending} onChange={(e) => setSelected(e.target.value)} className="mt-2 block min-h-10 w-full rounded-sm border border-border bg-card px-3">
        <optgroup label="Real tutorial screenshots">{BLOG_SCREENSHOTS.map((s) => <option key={s.id} value={`guide:${s.id}`}>{s.label}</option>)}</optgroup>
        <optgroup label="Published reel examples">{examples.data?.map((r) => <option key={r.id} value={`reel:${r.id}`}>{r.brand} · {r.display_title || r.title}</option>)}</optgroup>
      </select></label>
      <Button type="button" variant="outline" disabled={disabled || visuals.length >= 20 || upload.isPending} onClick={() => { const s = BLOG_SCREENSHOTS.find((s) => selected === `guide:${s.id}`); const r = examples.data?.find((r) => selected === `reel:${r.id}`); add(selected, s?.width ?? 1080, s?.height ?? 1350, s?.label ?? `${r?.brand ?? 'Brand'} finished reel example`); }}>Add visual</Button>
      <label className="text-[14px]">Upload screenshot<Input aria-label="Upload screenshot" type="file" accept="image/png,image/jpeg,image/webp" disabled={disabled || !articleId || upload.isPending || visuals.length >= 20} onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate(file); e.target.value = ''; }} /></label>
    </div>
    {upload.isPending && <p role="status">Uploading private image…</p>}{error && <p role="alert" className="text-destructive">{error}</p>}{examples.isError && <p role="alert">Published examples couldn't be loaded. You can still use screenshots.</p>}
    {!visuals.length && <p className="text-[14px] text-secondary-text">No visuals yet.</p>}
    <div className="space-y-4">{visuals.map((v, i) => <div key={v.id} className="min-w-0 rounded-sm border border-border p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2"><b className="mr-auto text-[14px]">Visual {i + 1}</b><Button type="button" variant="outline" size="sm" disabled={disabled || i === 0} aria-label={`Move visual ${i + 1} up`} onClick={() => move(i, -1)}>Move up</Button><Button type="button" variant="outline" size="sm" disabled={disabled || i === visuals.length - 1} aria-label={`Move visual ${i + 1} down`} onClick={() => move(i, 1)}>Move down</Button><Button type="button" variant="destructive-plain" size="sm" disabled={disabled} aria-label={`Remove visual ${i + 1}`} onClick={() => onChange(visuals.filter((x) => x.id !== v.id))}>Remove</Button></div>
      {sources.data?.[v.source] && <img src={sources.data[v.source]} alt={v.alt || 'Visual awaiting a description'} width={v.width} height={v.height} loading="lazy" className="mb-4 max-h-48 w-full object-contain" />}
      <div className="grid gap-3 sm:grid-cols-2"><label className="min-w-0 text-[14px]">Alternative text<Input value={v.alt} disabled={disabled} onChange={(e) => patch(v.id, { alt: e.target.value })} /></label><label className="min-w-0 text-[14px]">Caption<Input value={v.caption} disabled={disabled} onChange={(e) => patch(v.id, { caption: e.target.value })} /></label></div>
      <label className="mt-3 block text-[14px]">Show after section<select aria-label={`Show visual ${i + 1} after section`} value={v.afterHeading} disabled={disabled} onChange={(e) => patch(v.id, { afterHeading: e.target.value })} className="mt-2 block min-h-10 w-full rounded-sm border border-border bg-card px-3"><option value="">Introduction</option>{headings.map((h) => <option key={h} value={h}>{h}</option>)}{v.afterHeading && !headings.includes(v.afterHeading) && <option value={v.afterHeading}>{v.afterHeading} (section removed; shown at end)</option>}</select></label>
    </div>)}</div>
    <p className="mt-4 text-[12px] text-secondary-text">Tutorial screenshots are real earlier captures; check them against the current screen before publication. Removing a visual does not delete files used by a published version.</p>
  </Card>;
}