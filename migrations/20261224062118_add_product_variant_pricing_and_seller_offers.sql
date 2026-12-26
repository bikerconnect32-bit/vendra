-- VENDRA: Product and variant pricing with seller-managed offers.

-- 1. Variant-level original/reference price.
ALTER TABLE public.product_variants
ADD COLUMN IF NOT EXISTS compare_at_price numeric(12,2);

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.product_variants'::regclass AND conname = 'product_variants_compare_at_price_check') THEN ALTER TABLE public.product_variants ADD CONSTRAINT product_variants_compare_at_price_check CHECK (compare_at_price IS NULL OR compare_at_price >= 0); END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.product_variants'::regclass AND conname = 'product_variants_id_product_id_key') THEN ALTER TABLE public.product_variants ADD CONSTRAINT product_variants_id_product_id_key UNIQUE (id, product_id); END IF; END $$;

-- 2. Seller-managed offers.
CREATE TABLE IF NOT EXISTS public.product_offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL
        REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id uuid,
    discount_type text NOT NULL
        CHECK (discount_type IN ('percentage', 'fixed_amount')),
    discount_value numeric(12,2) NOT NULL,
    starts_at timestamptz NOT NULL DEFAULT now(),
    ends_at timestamptz,
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CONSTRAINT product_offers_variant_product_fk
        FOREIGN KEY (variant_id, product_id)
        REFERENCES public.product_variants(id, product_id)
        ON DELETE CASCADE,

    CONSTRAINT product_offers_discount_value_check
        CHECK (
            discount_value > 0
            AND (
                (discount_type = 'percentage' AND discount_value <= 99.99)
                OR discount_type = 'fixed_amount'
            )
        ),

    CONSTRAINT product_offers_valid_dates_check
        CHECK (ends_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS product_offers_product_idx
ON public.product_offers(product_id);

CREATE INDEX IF NOT EXISTS product_offers_variant_idx
ON public.product_offers(variant_id);

CREATE INDEX IF NOT EXISTS product_offers_active_dates_idx
ON public.product_offers(is_active, starts_at, ends_at);

-- 3. Validate offer dates, fixed discounts and overlapping offers.
CREATE OR REPLACE FUNCTION public.validate_vendra_product_offer()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_base_price numeric(12,2);
    v_variant_price numeric(12,2);
BEGIN
    PERFORM 1
    FROM public.products
    WHERE id = NEW.product_id
    FOR UPDATE;

    SELECT base_price
    INTO v_base_price
    FROM public.products
    WHERE id = NEW.product_id;

    IF NEW.is_active AND (NEW.ends_at IS NULL OR NEW.ends_at > now()) THEN

        IF NEW.discount_type = 'fixed_amount' THEN

            IF NEW.variant_id IS NULL THEN
                IF NEW.discount_value > v_base_price THEN
                    RAISE EXCEPTION
                    'Fixed discount exceeds product selling price.';
                END IF;

                IF EXISTS (
                    SELECT 1
                    FROM public.product_variants v
                    WHERE v.product_id = NEW.product_id
                      AND NEW.discount_value >
                          COALESCE(v.price, v_base_price)
                ) THEN
                    RAISE EXCEPTION
                    'Product offer exceeds at least one variant selling price.';
                END IF;

            ELSE
                SELECT COALESCE(v.price, p.base_price)
                INTO v_variant_price
                FROM public.product_variants v
                JOIN public.products p ON p.id = v.product_id
                WHERE v.id = NEW.variant_id
                  AND v.product_id = NEW.product_id;

                IF v_variant_price IS NULL
                   OR NEW.discount_value > v_variant_price THEN
                    RAISE EXCEPTION
                    'Fixed discount exceeds variant selling price.';
                END IF;
            END IF;
        END IF;

        IF EXISTS (
            SELECT 1
            FROM public.product_offers o
            WHERE o.product_id = NEW.product_id
              AND o.variant_id IS NOT DISTINCT FROM NEW.variant_id
              AND o.is_active = true
              AND o.id <> NEW.id
              AND NEW.starts_at <
                  COALESCE(o.ends_at, 'infinity'::timestamptz)
              AND o.starts_at <
                  COALESCE(NEW.ends_at, 'infinity'::timestamptz)
        ) THEN
            RAISE EXCEPTION
            'Another active offer overlaps this product or variant period.';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'validate_vendra_product_offer_trigger' AND tgrelid = 'public.product_offers'::regclass AND NOT tgisinternal) THEN CREATE TRIGGER validate_vendra_product_offer_trigger
BEFORE INSERT OR UPDATE ON public.product_offers
FOR EACH ROW
EXECUTE FUNCTION public.validate_vendra_product_offer(); END IF; END $$;

-- 4. Validate product reference prices and existing fixed offers.
CREATE OR REPLACE FUNCTION public.validate_vendra_product_price()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    IF NEW.compare_at_price IS NOT NULL
       AND NEW.compare_at_price <= NEW.base_price THEN
        RAISE EXCEPTION
        'Original product price must be greater than selling price.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.product_variants v
        WHERE v.product_id = NEW.id
          AND v.compare_at_price IS NOT NULL
          AND v.compare_at_price <= COALESCE(v.price, NEW.base_price)
    ) THEN
        RAISE EXCEPTION
        'Product price change would invalidate a variant reference price.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.product_offers o
        WHERE o.product_id = NEW.id
          AND o.is_active = true
          AND (o.ends_at IS NULL OR o.ends_at > now())
          AND o.discount_type = 'fixed_amount'
          AND o.variant_id IS NULL
          AND o.discount_value > NEW.base_price
    ) THEN
        RAISE EXCEPTION
        'Product price cannot be lower than its active fixed discount.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.product_variants v
        JOIN public.product_offers o
          ON o.product_id = v.product_id
        WHERE v.product_id = NEW.id
          AND o.is_active = true
          AND (o.ends_at IS NULL OR o.ends_at > now())
          AND o.discount_type = 'fixed_amount'
          AND (o.variant_id IS NULL OR o.variant_id = v.id)
          AND o.discount_value > COALESCE(v.price, NEW.base_price)
    ) THEN
        RAISE EXCEPTION
        'Product price change would invalidate a variant offer.';
    END IF;

    RETURN NEW;
END;
$$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'validate_vendra_product_price_trigger' AND tgrelid = 'public.products'::regclass AND NOT tgisinternal) THEN CREATE TRIGGER validate_vendra_product_price_trigger
BEFORE INSERT OR UPDATE OF base_price, compare_at_price
ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.validate_vendra_product_price(); END IF; END $$;

-- 5. Validate variant reference prices and existing fixed offers.
CREATE OR REPLACE FUNCTION public.validate_vendra_variant_price()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_base_price numeric(12,2);
BEGIN
    PERFORM 1
    FROM public.products
    WHERE id = NEW.product_id
    FOR UPDATE;

    SELECT base_price
    INTO v_base_price
    FROM public.products
    WHERE id = NEW.product_id;

    IF v_base_price IS NULL THEN
        RAISE EXCEPTION 'Product does not exist.';
    END IF;

    IF NEW.compare_at_price IS NOT NULL
       AND NEW.compare_at_price <= COALESCE(NEW.price, v_base_price) THEN
        RAISE EXCEPTION
        'Original variant price must be greater than selling price.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM public.product_offers o
        WHERE o.product_id = NEW.product_id
          AND o.is_active = true
          AND (o.ends_at IS NULL OR o.ends_at > now())
          AND o.discount_type = 'fixed_amount'
          AND (o.variant_id IS NULL OR o.variant_id = NEW.id)
          AND o.discount_value > COALESCE(NEW.price, v_base_price)
    ) THEN
        RAISE EXCEPTION
        'Variant price change would invalidate an active fixed discount.';
    END IF;

    RETURN NEW;
END;
$$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'validate_vendra_variant_price_trigger' AND tgrelid = 'public.product_variants'::regclass AND NOT tgisinternal) THEN CREATE TRIGGER validate_vendra_variant_price_trigger
BEFORE INSERT OR UPDATE OF price, compare_at_price, product_id
ON public.product_variants
FOR EACH ROW
EXECUTE FUNCTION public.validate_vendra_variant_price(); END IF; END $$;

-- 6. Update offer timestamp automatically.
CREATE OR REPLACE FUNCTION public.update_vendra_offer_timestamp()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_vendra_offer_timestamp_trigger' AND tgrelid = 'public.product_offers'::regclass AND NOT tgisinternal) THEN CREATE TRIGGER update_vendra_offer_timestamp_trigger
BEFORE UPDATE ON public.product_offers
FOR EACH ROW
EXECUTE FUNCTION public.update_vendra_offer_timestamp(); END IF; END $$;

-- 7. Row-level security.
ALTER TABLE public.product_offers ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_offers' AND policyname = 'product_offers_read_own') THEN CREATE POLICY product_offers_read_own
ON public.product_offers
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid())
    )
); END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_offers' AND policyname = 'product_offers_read_public') THEN CREATE POLICY product_offers_read_public
ON public.product_offers
FOR SELECT TO anon, authenticated
USING (
    is_active = true
    AND starts_at <= now()
    AND (ends_at IS NULL OR ends_at > now())
    AND EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND p.is_active = true
          AND s.status = 'active'
    )
); END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_offers' AND policyname = 'product_offers_insert_own') THEN CREATE POLICY product_offers_insert_own
ON public.product_offers
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid())
    )
); END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_offers' AND policyname = 'product_offers_update_own') THEN CREATE POLICY product_offers_update_own
ON public.product_offers
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid())
    )
); END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'product_offers' AND policyname = 'product_offers_delete_own') THEN CREATE POLICY product_offers_delete_own
ON public.product_offers
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid())
    )
); END IF; END $$;

GRANT SELECT ON public.product_offers TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_offers TO authenticated;
