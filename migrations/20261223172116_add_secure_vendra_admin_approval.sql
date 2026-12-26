-- VENDRA secure seller approval and admin audit system

-- 1. Allow rejected seller stores.
ALTER TABLE public.seller_stores
DROP CONSTRAINT seller_stores_status_check;

ALTER TABLE public.seller_stores
ADD CONSTRAINT seller_stores_status_check
CHECK (status IN ('pending', 'active', 'suspended', 'rejected'));

-- 2. Trusted admin accounts.
CREATE TABLE public.admin_users (
    user_id text PRIMARY KEY REFERENCES public.profiles(id),
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.admin_users FROM PUBLIC, anon, authenticated;

-- 3. Seller approval audit history.
CREATE TABLE public.seller_store_approval_logs (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    store_id uuid NOT NULL REFERENCES public.seller_stores(id),
    admin_user_id text NOT NULL REFERENCES public.admin_users(user_id),
    previous_status text NOT NULL,
    new_status text NOT NULL,
    reason text,
    created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.seller_store_approval_logs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.seller_store_approval_logs FROM PUBLIC, anon, authenticated;

-- 4. Secure approval function.
CREATE OR REPLACE FUNCTION public.approve_seller_store(p_store_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_admin_id text;
    v_previous_status text;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.admin_users WHERE user_id = v_admin_id
    ) THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    UPDATE public.seller_stores
    SET status = 'active', updated_at = now()
    WHERE id = p_store_id AND status = 'pending'
    RETURNING 'pending' INTO v_previous_status;

    IF v_previous_status IS NULL THEN
        RAISE EXCEPTION 'Store not found or not pending';
    END IF;

    INSERT INTO public.seller_store_approval_logs
        (store_id, admin_user_id, previous_status, new_status, reason)
    VALUES
        (p_store_id, v_admin_id, v_previous_status, 'active', 'Approved by admin');

    RETURN jsonb_build_object('success', true, 'status', 'active');
END;
$function$;

-- 5. Secure rejection function.
CREATE OR REPLACE FUNCTION public.reject_seller_store(
    p_store_id uuid,
    p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_admin_id text;
    v_previous_status text;
BEGIN
    v_admin_id := auth.uid();

    IF v_admin_id IS NULL OR NOT EXISTS (
        SELECT 1 FROM public.admin_users WHERE user_id = v_admin_id
    ) THEN
        RAISE EXCEPTION 'Admin access required';
    END IF;

    IF p_reason IS NULL OR length(trim(p_reason)) < 5 THEN
        RAISE EXCEPTION 'A rejection reason of at least 5 characters is required';
    END IF;

    UPDATE public.seller_stores
    SET status = 'rejected', updated_at = now()
    WHERE id = p_store_id AND status = 'pending'
    RETURNING 'pending' INTO v_previous_status;

    IF v_previous_status IS NULL THEN
        RAISE EXCEPTION 'Store not found or not pending';
    END IF;

    INSERT INTO public.seller_store_approval_logs
        (store_id, admin_user_id, previous_status, new_status, reason)
    VALUES
        (p_store_id, v_admin_id, v_previous_status, 'rejected', trim(p_reason));

    RETURN jsonb_build_object('success', true, 'status', 'rejected');
END;
$function$;

-- 6. Authenticated users may call the functions,
-- but each function independently checks admin membership.
REVOKE ALL ON FUNCTION public.approve_seller_store(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reject_seller_store(uuid, text) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.approve_seller_store(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_seller_store(uuid, text) TO authenticated;