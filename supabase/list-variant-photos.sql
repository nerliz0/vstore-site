-- Read-only inventory of public variant artwork for this Vstore project.
select created_at,
       'https://eiyloljrxobeeotjzgqe.supabase.co/storage/v1/object/public/variant-photos/' || name as photo_url
from storage.objects
where bucket_id = 'variant-photos'
order by created_at desc;
