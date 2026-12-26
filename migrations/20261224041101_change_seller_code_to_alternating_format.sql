-- VENDRA alternating seller code format: VND-L#L#L#

ALTER SEQUENCE public.vendra_seller_code_seq
    MAXVALUE 17576000
    NO CYCLE;

CREATE OR REPLACE FUNCTION public.generate_vendra_seller_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
    v_number bigint;
    v_code text := '';
    v_char_value integer;
    v_radix integer;
    v_i integer;
    v_alphabet text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
BEGIN
    v_number := nextval('public.vendra_seller_code_seq'::regclass);

    v_number := MOD(v_number * 104729 + 8765432, 17576000);

    FOR v_i IN REVERSE 6..1 LOOP
        IF MOD(v_i, 2) = 0 THEN
            v_radix := 10;
            v_char_value := MOD(v_number, v_radix)::integer;
            v_code := v_char_value::text || v_code;
        ELSE
            v_radix := 26;
            v_char_value := MOD(v_number, v_radix)::integer;
            v_code := SUBSTRING(v_alphabet FROM v_char_value + 1 FOR 1) || v_code;
        END IF;

        v_number := v_number / v_radix;
    END LOOP;

    RETURN 'VND-' || v_code;
END;
$function$;

-- Temporarily disable the protection trigger for the existing-code update.
ALTER TABLE public.seller_stores
DISABLE TRIGGER prevent_vendra_seller_code_change_trigger;

-- Remove the old format rule BEFORE updating existing codes.
ALTER TABLE public.seller_stores
DROP CONSTRAINT seller_stores_seller_code_format_check;

-- Generate new codes for existing sellers.
UPDATE public.seller_stores
SET seller_code = public.generate_vendra_seller_code();

-- Enforce the new alternating letter-digit format.
ALTER TABLE public.seller_stores
ADD CONSTRAINT seller_stores_seller_code_format_check
CHECK (seller_code ~ '^VND-[A-Z][0-9][A-Z][0-9][A-Z][0-9]$');

-- Restore the protection trigger.
ALTER TABLE public.seller_stores
ENABLE TRIGGER prevent_vendra_seller_code_change_trigger;

REVOKE ALL ON FUNCTION public.generate_vendra_seller_code()
FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.generate_vendra_seller_code()
TO authenticated;
