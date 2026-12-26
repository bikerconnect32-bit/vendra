-- VENDRA permanent seller codes.
-- Format: VND-XXXXXX using 32 unambiguous characters.

ALTER TABLE public.seller_stores
ADD COLUMN seller_code text;

CREATE SEQUENCE public.vendra_seller_code_seq
    START WITH 1
    INCREMENT BY 1
    MINVALUE 1
    MAXVALUE 1073741823
    NO CYCLE;

CREATE OR REPLACE FUNCTION public.generate_vendra_seller_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    v_number bigint;
    v_code text := '';
    v_i integer;
BEGIN
    v_number := nextval('public.vendra_seller_code_seq'::regclass);

    FOR v_i IN 1..6 LOOP
        v_code := substr(v_alphabet, (v_number % 32)::integer + 1, 1) || v_code;
        v_number := v_number / 32;
    END LOOP;

    IF v_number > 0 THEN
        RAISE EXCEPTION 'VENDRA seller code capacity exhausted';
    END IF;

    RETURN 'VND-' || v_code;
END;
$function$;

REVOKE ALL ON FUNCTION public.generate_vendra_seller_code()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.generate_vendra_seller_code()
TO authenticated;

-- Assign permanent codes to existing sellers.
UPDATE public.seller_stores
SET seller_code = public.generate_vendra_seller_code()
WHERE seller_code IS NULL;

ALTER TABLE public.seller_stores
ALTER COLUMN seller_code
SET DEFAULT public.generate_vendra_seller_code();

ALTER TABLE public.seller_stores
ALTER COLUMN seller_code SET NOT NULL;

ALTER TABLE public.seller_stores
ADD CONSTRAINT seller_stores_seller_code_key UNIQUE (seller_code);

ALTER TABLE public.seller_stores
ADD CONSTRAINT seller_stores_seller_code_format_check
CHECK (seller_code ~ '^VND-[A-HJ-NP-Z2-9]{6}$');

-- Shop names can be duplicated.
-- Keep the slug column, but no longer require it to be unique.
ALTER TABLE public.seller_stores
DROP CONSTRAINT seller_stores_slug_key;

-- Prevent seller codes from being changed after assignment.
CREATE OR REPLACE FUNCTION public.prevent_vendra_seller_code_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $function$
BEGIN
    IF NEW.seller_code IS DISTINCT FROM OLD.seller_code THEN
        RAISE EXCEPTION 'Seller codes are permanent and cannot be changed';
    END IF;

    RETURN NEW;
END;
$function$;

CREATE TRIGGER prevent_vendra_seller_code_change_trigger
BEFORE UPDATE OF seller_code ON public.seller_stores
FOR EACH ROW
EXECUTE FUNCTION public.prevent_vendra_seller_code_change();