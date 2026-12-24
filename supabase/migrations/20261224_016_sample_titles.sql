-- Migration 016: remove programme and company names from sample-design titles, and hide sd-003
-- (its background pattern repeats another company's logo). Titles only; no price or other product is touched.
update public.services set title = v.title from (values
  ('sd-032', 'Kids workbook cover – cubes theme'),
  ('sd-033', 'Kids workbook cover – kites theme'),
  ('sd-034', 'Kids workbook cover – triangles theme'),
  ('sd-035', 'Kids exercise book cover – reading theme'),
  ('sd-036', 'Kids workbook cover – green theme'),
  ('sd-037', 'Kids workbook cover – paper plane theme'),
  ('sd-038', 'Kids workbook cover – snow theme'),
  ('sd-039', 'Kids workbook cover – horse theme'),
  ('sd-040', 'Kids workbook cover – space road theme'),
  ('sd-041', 'Kids workbook cover – pink theme')
) as v (id, title) where services.id = v.id and 'sample-design' = any(services.tags);
update public.services set workflow_status = 'unpublished' where id = 'sd-003' and 'sample-design' = any(tags);
