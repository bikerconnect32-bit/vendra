-- Require an active, approved seller store for all product management.
-- Preserve existing public and seller read policies.

-- Products
DROP POLICY IF EXISTS products_insert_own ON public.products;
DROP POLICY IF EXISTS products_update_own ON public.products;
DROP POLICY IF EXISTS products_delete_own ON public.products;

CREATE POLICY products_insert_own ON public.products
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY products_update_own ON public.products
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY products_delete_own ON public.products
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

-- Product variants
DROP POLICY IF EXISTS variants_manage_own ON public.product_variants;
DROP POLICY IF EXISTS variants_insert_own ON public.product_variants;
DROP POLICY IF EXISTS variants_update_own ON public.product_variants;
DROP POLICY IF EXISTS variants_delete_own ON public.product_variants;

CREATE POLICY variants_insert_own ON public.product_variants
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_variants.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY variants_update_own ON public.product_variants
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_variants.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_variants.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY variants_delete_own ON public.product_variants
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_variants.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

-- Product images
DROP POLICY IF EXISTS images_manage_own ON public.product_images;
DROP POLICY IF EXISTS images_insert_own ON public.product_images;
DROP POLICY IF EXISTS images_update_own ON public.product_images;
DROP POLICY IF EXISTS images_delete_own ON public.product_images;

CREATE POLICY images_insert_own ON public.product_images
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_images.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY images_update_own ON public.product_images
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_images.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_images.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY images_delete_own ON public.product_images
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_images.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

-- Seller product offers
DROP POLICY IF EXISTS product_offers_insert_own ON public.product_offers;
DROP POLICY IF EXISTS product_offers_update_own ON public.product_offers;
DROP POLICY IF EXISTS product_offers_delete_own ON public.product_offers;

CREATE POLICY product_offers_insert_own ON public.product_offers
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY product_offers_update_own ON public.product_offers
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);

CREATE POLICY product_offers_delete_own ON public.product_offers
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_offers.product_id
          AND s.owner_id = (SELECT auth.uid()::text)
          AND s.status = 'active'
    )
);