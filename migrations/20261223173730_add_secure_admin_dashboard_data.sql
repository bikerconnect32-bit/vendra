-- Secure VENDRA admin dashboard data functions.

-- 1. Return pending seller applications to verified admins only.
CREATE OR REPLACE FUNCTION public.get_admin_pending_seller_stores()
RETURNS TABLE (
    id uuid,
    owner_id text,
    store_name text,
    slug text,
    description text,
    city text,
    state text,
    pincode text,
    status text,
    created_at timestamptz,
    updated_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_admin_id text;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.admin_users a
        WHERE a.user_id = v_admin_id
    ) THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    RETURN QUERY
    SELECT
        s.id, s.owner_id, s.store_name, s.slug,
        s.description, s.city, s.state, s.pincode,
        s.status, s.created_at, s.updated_at
    FROM public.seller_stores s
    WHERE s.status = 'pending'
    ORDER BY s.created_at DESC;
END;
$function$;

-- 2. Return seller approval history to verified admins only.
CREATE OR REPLACE FUNCTION public.get_admin_seller_approval_history()
RETURNS TABLE (
    log_id bigint,
    store_id uuid,
    store_name text,
    admin_user_id text,
    admin_name text,
    previous_status text,
    new_status text,
    reason text,
    created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_admin_id text;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.admin_users a
        WHERE a.user_id = v_admin_id
    ) THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    RETURN QUERY
    SELECT
        l.id, l.store_id, s.store_name,
        l.admin_user_id, p.full_name,
        l.previous_status, l.new_status,
        l.reason, l.created_at
    FROM public.seller_store_approval_logs l
    JOIN public.seller_stores s ON s.id = l.store_id
    JOIN public.profiles p ON p.id = l.admin_user_id
    ORDER BY l.created_at DESC;
END;
$function$;

-- 3. Restrict execution permissions.
REVOKE ALL ON FUNCTION public.get_admin_pending_seller_stores() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_admin_seller_approval_history() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_admin_pending_seller_stores() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_admin_seller_approval_history() TO authenticated;
-- 3. Restrict dashboard functions to authenticated users.
REVOKE ALL ON FUNCTION public.get_admin_pending_seller_stores()
FROM PUBLIC, anon;

REVOKE ALL ON FUNCTION public.get_admin_seller_approval_history()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.get_admin_pending_seller_stores()
TO authenticated;

GRANT EXECUTE ON FUNCTION public.get_admin_seller_approval_history()
TO authenticated;
