CREATE OR REPLACE FUNCTION private.approve_brand_request(_request_id uuid, _admin_id uuid, _admin_note text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE req public.brand_requests%ROWTYPE; bid uuid; wid uuid; base_slug text; slug_value text; suffix integer:=1; cid uuid;
BEGIN
 IF NOT private.has_role(_admin_id,'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
 SELECT * INTO req FROM public.brand_requests WHERE id=_request_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
 IF req.status='approved' AND req.created_brand_id IS NOT NULL THEN RETURN req.created_brand_id; END IF;
 IF req.status<>'pending' THEN RAISE EXCEPTION 'Request already reviewed'; END IF;
 IF req.outreach_id IS NOT NULL THEN
  SELECT b.id, b.workspace_id INTO bid, wid FROM public.brand_outreach o JOIN public.directory_brands b ON b.slug=o.brand_slug WHERE o.id=req.outreach_id;
  IF bid IS NOT NULL THEN
   IF EXISTS(SELECT 1 FROM public.brand_requests WHERE created_brand_id=bid AND id<>_request_id) THEN RAISE EXCEPTION 'This brand page is already linked to another request'; END IF;
   UPDATE public.brand_requests SET status='approved',admin_note=nullif(_admin_note,''),reviewed_at=now(),reviewed_by=_admin_id,created_brand_id=bid,needs_info_at=NULL WHERE id=_request_id;
   INSERT INTO public.admin_audit_log(admin_user_id,action,workspace_id,target,reason) VALUES(_admin_id,'brand_request.approve_existing',wid,'brand_request:'||_request_id::text,_admin_note);
   RETURN bid;
  END IF;
 END IF;
 SELECT id INTO cid FROM public.categories WHERE name=req.category;
 IF cid IS NULL OR req.description IS NULL OR cardinality(req.moods) < 1 OR (SELECT count(*) FROM public.moods WHERE name=ANY(req.moods))<>cardinality(req.moods) THEN RAISE EXCEPTION 'Request profile is incomplete'; END IF;
 base_slug:=trim(both '-' from regexp_replace(lower(translate(req.brand, 'ÀÁÂÃÄÅàáâãäåÈÉÊËèéêëÌÍÎÏìíîïÒÓÔÕÖòóôõöÙÚÛÜùúûüÇçÑñ', 'AAAAAAaaaaaaEEEEeeeeIIIIiiiiOOOOOoooooUUUUuuuuCcNn')),'[^a-z0-9]+','-','g'));
 IF length(base_slug)<3 THEN base_slug:='brand'; END IF;
 slug_value:=left(base_slug,30);
 WHILE EXISTS(SELECT 1 FROM public.directory_brands WHERE slug=slug_value) OR EXISTS(SELECT 1 FROM public.directory_slug_history WHERE old_slug=slug_value) LOOP
 suffix:=suffix+1; slug_value:=left(base_slug,30-length(suffix::text)-1)||'-'||suffix::text;
 END LOOP;
 INSERT INTO public.workspaces(name,owner_id) VALUES('Editorial · '||req.brand,NULL) RETURNING id INTO wid;
 INSERT INTO public.directory_brands(workspace_id,name,website_url,category,category_id,description,logo_url,slug,is_editorial,moods,affiliated,status)
 VALUES(wid,req.brand,req.website,req.category,cid,req.description,req.logo_url,slug_value,true,req.moods,false,'draft') RETURNING id INTO bid;
 INSERT INTO public.brand_moods(brand_id,mood_id) SELECT bid,id FROM public.moods WHERE name=ANY(req.moods);
 UPDATE public.brand_requests SET status='approved',admin_note=nullif(_admin_note,''),reviewed_at=now(),reviewed_by=_admin_id,created_brand_id=bid,needs_info_at=NULL WHERE id=_request_id;
 INSERT INTO public.admin_audit_log(admin_user_id,action,workspace_id,target,reason) VALUES(_admin_id,'brand_request.approve_existing_or_new',wid,'brand_request:'||_request_id::text,_admin_note);
 RETURN bid;
END $function$;