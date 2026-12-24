# src/lib/site

- Public page weight: thumbnails play `preview_url` clips (kept in `site-reels/previews/`, full video only in the player), homepage photos use `sizedPhotoSrc()` copies, Stripe loads via the `/pure` entry and Tag Manager after page load unless the landing URL has a query, so marketing pages stay light without losing checkout or click IDs.
