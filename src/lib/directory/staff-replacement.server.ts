/* eslint-disable @typescript-eslint/no-explicit-any */
import { findLatestVideo } from './directory.server';
import { reelMediaPath } from './published-media';

/** Resolve the original project's exports, not the editorial brand's workspace. */
export async function latestStaffReplacement(sb: any, id: string) {
  const { data: reel, error } = await sb.from('directory_reels').select('id, ad_id, status, video_url, pending_status, projects(workspace_id)').eq('id', id).single();
  if (error || !reel) throw new Error('This reel could not be found.');
  if (reel.status !== 'live') throw new Error('Only a live reel can be replaced.');
  if (reel.pending_status === 'in_review') throw new Error('This reel already has an update waiting. Approve or decline it in Reel updates first.');
  const ws = reel.projects?.workspace_id as string | undefined;
  if (!reel.ad_id || !ws) throw new Error('The original ad is no longer available.');
  const source = await findLatestVideo(sb, ws, reel.ad_id);
  if (!source) throw new Error('Export an MP4 of the original ad first, then try again.');
  return { reel, ws, source };
}

export async function replaceStaffReel(sb: any, id: string, expectedSource: string, expectedLive: string | null) {
  const { reel, ws, source } = await latestStaffReplacement(sb, id);
  if (source !== expectedSource || reel.video_url !== expectedLive) throw new Error('The export or live reel changed. Close this review and open it again.');
  const dest = reelMediaPath(ws, reel.ad_id, crypto.randomUUID(), 'video');
  const { error: copyError } = await sb.storage.from('media').copy(source.slice(6), dest);
  if (copyError) throw new Error('Could not copy the latest export. The live reel is unchanged.');
  const query = sb.from('directory_reels').update({ video_url: `media:${dest}`, preview_url: null, pending_status: 'none', pending_video_url: null, pending_submitted_at: null, pending_note: null }).eq('id', id).eq('status', 'live').neq('pending_status', 'in_review');
  const guarded = expectedLive === null ? query.is('video_url', null) : query.eq('video_url', expectedLive);
  const { data, error } = await guarded.select('id').maybeSingle();
  if (error) throw new Error('Could not replace this reel. The previous live video is unchanged.');
  if (!data) throw new Error('The live reel changed during review. Open the review again.');
  return { source, video: `media:${dest}`, workspace: ws };
}