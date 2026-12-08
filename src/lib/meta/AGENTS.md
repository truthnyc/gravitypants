# Meta Ads
- Meta Ads: per-workspace `meta_connections` (service-only, AES-GCM token via META_TOKEN_ENCRYPTION_KEY) in `src/lib/meta`; Facebook Login for Business uses META_CONFIG_ID with signed workspace-bound state, and asset choices are limited to what the brand shared, so tokens never reach the browser.
- Meta deletion callbacks use the service-only atomic `complete_meta_deletion` receipt and `/meta-deletion?code=…`; public lookups return only request timestamps/completion, never Meta user or workspace details, and dashboard URLs stay free of tracking parameters.
