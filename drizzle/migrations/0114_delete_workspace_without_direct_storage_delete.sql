CREATE OR REPLACE FUNCTION private.delete_workspace(_ws uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE n int; b record; ed uuid;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = _ws AND user_id = auth.uid() AND role = 'owner') THEN
    RAISE EXCEPTION 'Only the owner can delete this workspace';
  END IF;
  SELECT count(*) INTO n FROM workspace_members WHERE user_id = auth.uid();
  IF n < 2 THEN RAISE EXCEPTION 'You can''t delete your only workspace'; END IF;
  IF EXISTS (SELECT 1 FROM workspace_billing WHERE workspace_id = _ws AND stripe_subscription_id IS NOT NULL AND status IN ('active','trialing','past_due') AND NOT cancel_at_period_end) THEN
    RAISE EXCEPTION 'This workspace has an active paid plan. Cancel it in Manage Billing first';
  END IF;

  -- Published reels (Aimanté live or in review, Gravity Pants Showcase, or website reels) survive:
  -- their brand moves to its own editorial workspace together with the reel's ad.
  FOR b IN
    SELECT db.* FROM directory_brands db
    WHERE db.workspace_id = _ws AND (
      EXISTS (SELECT 1 FROM directory_reels r WHERE r.brand_id = db.id AND (r.status IN ('live','in_review') OR r.in_showcase))
      OR EXISTS (SELECT 1 FROM site_reels s WHERE s.brand_id = db.id))
  LOOP
    INSERT INTO workspaces(name, owner_id) VALUES ('Editorial · ' || b.name, NULL) RETURNING id INTO ed;
    UPDATE projects SET workspace_id = ed, brand_kit_id = NULL, template_id = CASE WHEN template_id IN (SELECT id FROM templates WHERE workspace_id = _ws) THEN NULL ELSE template_id END
      WHERE id IN (SELECT ad_id FROM directory_reels WHERE brand_id = b.id AND (status IN ('live','in_review') OR in_showcase));
    UPDATE directory_reels SET template_id = NULL
      WHERE brand_id = b.id AND template_id IN (SELECT id FROM templates WHERE workspace_id = _ws);
    UPDATE directory_brands SET workspace_id = ed, is_editorial = true WHERE id = b.id;
    DELETE FROM directory_reels WHERE brand_id = b.id AND NOT (status IN ('live','in_review') OR in_showcase);
  END LOOP;

  -- Stored files are removed by the server through the Storage API after this returns:
  -- storage refuses direct SQL deletes.
  DELETE FROM projects WHERE workspace_id = _ws;
  DELETE FROM assets WHERE workspace_id = _ws;
  DELETE FROM brand_kit WHERE workspace_id = _ws;
  DELETE FROM workspaces WHERE id = _ws;
END $function$;