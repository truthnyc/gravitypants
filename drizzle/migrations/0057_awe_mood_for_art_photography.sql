-- New master mood: awe, filed under the Dramatic family.
INSERT INTO public.moods (name, family, kind, sort_order, family_id)
SELECT 'awe', 'Dramatic', 'mood', 44, (SELECT id FROM public.mood_families WHERE name = 'Dramatic')
ON CONFLICT (name) DO NOTHING;

-- Art & Photography mood selection: awe, calm, timeless (calm and timeless already linked).
INSERT INTO public.category_moods (category, category_id, mood_id, sort_order)
SELECT 'Art & Photography', c.id, m.id, 0
FROM public.categories c, public.moods m
WHERE c.name = 'Art & Photography' AND m.name IN ('awe', 'calm', 'timeless')
ON CONFLICT (category, mood_id) DO NOTHING;