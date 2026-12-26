-- Remove the broad table-level INSERT permission.
REVOKE INSERT ON TABLE public.seller_stores FROM authenticated;

-- Explicitly remove INSERT permission on protected columns.
REVOKE INSERT (id, status, created_at, updated_at)
ON TABLE public.seller_stores FROM authenticated;

-- Allow only seller registration fields.
GRANT INSERT (
    owner_id,
    store_name,
    slug,
    description,
    logo_url,
    banner_url,
    city,
    state,
    pincode
)
ON TABLE public.seller_stores TO authenticated;