ALTER TABLE public.site_reels ADD COLUMN IF NOT EXISTS preview_url text;
ALTER TABLE public.directory_reels ADD COLUMN IF NOT EXISTS preview_url text;
COMMENT ON COLUMN public.site_reels.preview_url IS 'Small preview clip for thumbnails (site-reels:previews/<id>.mp4). Null falls back to video_url.';
COMMENT ON COLUMN public.directory_reels.preview_url IS 'Small preview clip for thumbnails (site-reels:previews/dir-<id>.mp4). Null falls back to video_url.';