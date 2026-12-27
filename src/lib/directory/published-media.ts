/** Each upload gets its own address; cached approved files are never overwritten. */
export function reelMediaPath(workspace: string, ad: string, revision: string, kind: 'poster' | 'video' | 'pending'): string {
  return `${workspace}/directory/${ad}-${revision}${kind === 'pending' ? '-pending' : ''}.${kind === 'poster' ? 'jpg' : 'mp4'}`;
}

/** Keep the exported frame's native resolution for large and high-density brand cards. */
export function reelPosterSize(width: number, height: number) {
  return { width, height };
}

/** Only the exact reviewed revision can replace live media; old clips must not survive it. */
export function approvedReelMedia(reel: { status: string; pending_status: string; pending_video_url: string | null }) {
  if (reel.status !== 'live' || reel.pending_status !== 'in_review' || !reel.pending_video_url)
    throw new Error("This reel has no live update waiting for approval.");
  return { video_url: reel.pending_video_url, preview_url: null, pending_status: 'none', pending_video_url: null, pending_submitted_at: null, pending_note: null };
}