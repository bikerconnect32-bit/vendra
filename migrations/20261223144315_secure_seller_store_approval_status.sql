-- Remove broad INSERT permission.
REVOKE INSERT ON TABLE public.seller_stores FROM authenticated;

-- Prevent users from supplying protected fields.
REVOKE INSERT (id, status, created_at, updated_at)
ON TABLE public.seller_stores FROM authenticated;

-- Allow only the fields needed to register a store.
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
