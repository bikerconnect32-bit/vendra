
-- VENDRA marketplace foundation
-- PostgreSQL / AWS Amplify Gen3

-- 1. User profiles
CREATE TABLE public.profiles (
    id text PRIMARY KEY DEFAULT auth.uid(),
    full_name text,
    phone text UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Seller storefronts
CREATE TABLE public.seller_stores (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id text NOT NULL UNIQUE REFERENCES public.profiles(id),
    store_name text NOT NULL,
    slug text NOT NULL UNIQUE,
    description text,
    logo_url text,
    banner_url text,
    city text,
    state text,
    pincode text,
    status text NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending','active','suspended')),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Product categories
CREATE TABLE public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    parent_id uuid REFERENCES public.categories(id),
    is_active boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Products
CREATE TABLE public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_store_id uuid NOT NULL REFERENCES public.seller_stores(id),
    category_id uuid REFERENCES public.categories(id),
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    brand text,
    base_price numeric(12,2) NOT NULL CHECK (base_price >= 0),
    compare_at_price numeric(12,2),
    is_active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (seller_store_id, slug)
);

-- 5. Product sizes, colours and inventory
CREATE TABLE public.product_variants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    sku text,
    size text,
    color text,
    price numeric(12,2) CHECK (price >= 0),
    stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, sku)
);

-- 6. Product images
CREATE TABLE public.product_images (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    image_url text NOT NULL,
    display_order integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Customer delivery addresses
CREATE TABLE public.customer_addresses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
    recipient_name text NOT NULL,
    phone text NOT NULL,
    address_line text NOT NULL,
    landmark text,
    city text NOT NULL,
    state text NOT NULL,
    pincode text NOT NULL,
    is_default boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Shopping carts
CREATE TABLE public.carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL UNIQUE DEFAULT auth.uid() REFERENCES public.profiles(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Cart items
CREATE TABLE public.cart_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES public.products(id),
    variant_id uuid REFERENCES public.product_variants(id),
    quantity integer NOT NULL CHECK (quantity > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX cart_items_unique_variant
ON public.cart_items (
    cart_id,
    product_id,
    COALESCE(variant_id, '00000000-0000-0000-0000-000000000000'::uuid)
);

-- 10. Seller-specific orders
CREATE TABLE public.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number text NOT NULL UNIQUE,
    buyer_id text NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
    seller_store_id uuid NOT NULL REFERENCES public.seller_stores(id),
    shipping_address jsonb NOT NULL,
    subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
    shipping_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (shipping_amount >= 0),
    total_amount numeric(12,2) NOT NULL CHECK (total_amount >= 0),
    payment_method text,
    payment_status text NOT NULL DEFAULT 'pending'
        CHECK (payment_status IN ('pending','paid','failed','refunded')),
    order_status text NOT NULL DEFAULT 'placed'
        CHECK (order_status IN ('placed','confirmed','packed','shipped','delivered','cancelled')),
    seller_delivery_reference text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Order item snapshots
CREATE TABLE public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id uuid REFERENCES public.products(id),
    variant_id uuid REFERENCES public.product_variants(id),
    product_name text NOT NULL,
    selected_size text,
    selected_color text,
    unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0),
    quantity integer NOT NULL CHECK (quantity > 0),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 12. Seller monthly subscriptions
CREATE TABLE public.seller_subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    seller_store_id uuid NOT NULL REFERENCES public.seller_stores(id),
    plan_name text NOT NULL DEFAULT 'VENDRA Seller Basic',
    amount numeric(12,2) NOT NULL DEFAULT 199,
    currency text NOT NULL DEFAULT 'INR',
    billing_interval text NOT NULL DEFAULT 'monthly',
    razorpay_plan_id text,
    razorpay_subscription_id text UNIQUE,
    status text NOT NULL DEFAULT 'created'
        CHECK (status IN ('created','authenticated','active','pending','halted','cancelled','expired')),
    current_period_start timestamptz,
    current_period_end timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 13. Razorpay webhook event records
CREATE TABLE public.payment_webhook_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    provider text NOT NULL DEFAULT 'razorpay',
    event_id text NOT NULL UNIQUE,
    event_type text NOT NULL,
    processed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Customer favourites
CREATE TABLE public.favorites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id text NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (user_id, product_id)
);

-- 15. Product reviews
CREATE TABLE public.reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id),
    buyer_id text NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id),
    order_id uuid NOT NULL REFERENCES public.orders(id),
    rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment text,
    is_published boolean NOT NULL DEFAULT true,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (product_id, buyer_id, order_id)
);

-- Performance indexes
CREATE INDEX products_store_idx ON public.products(seller_store_id);
CREATE INDEX products_category_idx ON public.products(category_id);
CREATE INDEX products_active_idx ON public.products(is_active);
CREATE INDEX variants_product_idx ON public.product_variants(product_id);
CREATE INDEX images_product_idx ON public.product_images(product_id);
CREATE INDEX addresses_user_idx ON public.customer_addresses(user_id);
CREATE INDEX orders_buyer_idx ON public.orders(buyer_id);
CREATE INDEX orders_store_idx ON public.orders(seller_store_id);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX subscriptions_store_idx ON public.seller_subscriptions(seller_store_id);
CREATE INDEX reviews_product_idx ON public.reviews(product_id);

-- Enable row-level security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seller_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- Profile policies
CREATE POLICY profiles_select_own ON public.profiles
FOR SELECT TO authenticated USING (id = (SELECT auth.uid()));

CREATE POLICY profiles_insert_own ON public.profiles
FOR INSERT TO authenticated WITH CHECK (id = (SELECT auth.uid()));

CREATE POLICY profiles_update_own ON public.profiles
FOR UPDATE TO authenticated
USING (id = (SELECT auth.uid()))
WITH CHECK (id = (SELECT auth.uid()));

-- Store policies
CREATE POLICY stores_read ON public.seller_stores
FOR SELECT TO anon, authenticated
USING (status = 'active' OR owner_id = (SELECT auth.uid()));

CREATE POLICY stores_insert_own ON public.seller_stores
FOR INSERT TO authenticated
WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY stores_update_own ON public.seller_stores
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

-- Category policies
CREATE POLICY categories_read ON public.categories
FOR SELECT TO anon, authenticated USING (is_active = true);

-- Product policies
CREATE POLICY products_read ON public.products
FOR SELECT TO anon, authenticated
USING (
    (is_active = true AND EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id AND s.status = 'active'
    ))
    OR EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = products.seller_store_id AND s.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY products_insert_own ON public.products
FOR INSERT TO authenticated
WITH CHECK (EXISTS (
    SELECT 1 FROM public.seller_stores s
    WHERE s.id = seller_store_id AND s.owner_id = (SELECT auth.uid())
));

CREATE POLICY products_update_own ON public.products
FOR UPDATE TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.seller_stores s
    WHERE s.id = products.seller_store_id AND s.owner_id = (SELECT auth.uid())
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.seller_stores s
    WHERE s.id = products.seller_store_id AND s.owner_id = (SELECT auth.uid())
));

CREATE POLICY products_delete_own ON public.products
FOR DELETE TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.seller_stores s
    WHERE s.id = products.seller_store_id AND s.owner_id = (SELECT auth.uid())
));

-- Product variant policies
CREATE POLICY variants_read ON public.product_variants
FOR SELECT TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_variants.product_id
          AND (
              (p.is_active = true AND s.status = 'active')
              OR s.owner_id = (SELECT auth.uid())
          )
    )
);

CREATE POLICY variants_manage_own ON public.product_variants
FOR ALL TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.products p
    JOIN public.seller_stores s ON s.id = p.seller_store_id
    WHERE p.id = product_id AND s.owner_id = (SELECT auth.uid())
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.products p
    JOIN public.seller_stores s ON s.id = p.seller_store_id
    WHERE p.id = product_id AND s.owner_id = (SELECT auth.uid())
));

-- Product image policies
CREATE POLICY images_read ON public.product_images
FOR SELECT TO anon, authenticated
USING (
    EXISTS (
        SELECT 1 FROM public.products p
        JOIN public.seller_stores s ON s.id = p.seller_store_id
        WHERE p.id = product_images.product_id
          AND (
              (p.is_active = true AND s.status = 'active')
              OR s.owner_id = (SELECT auth.uid())
          )
    )
);

CREATE POLICY images_manage_own ON public.product_images
FOR ALL TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.products p
    JOIN public.seller_stores s ON s.id = p.seller_store_id
    WHERE p.id = product_id AND s.owner_id = (SELECT auth.uid())
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.products p
    JOIN public.seller_stores s ON s.id = p.seller_store_id
    WHERE p.id = product_id AND s.owner_id = (SELECT auth.uid())
));

-- Address policies
CREATE POLICY addresses_manage_own ON public.customer_addresses
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

-- Cart policies
CREATE POLICY carts_manage_own ON public.carts
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY cart_items_manage_own ON public.cart_items
FOR ALL TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.carts c
    WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid())
))
WITH CHECK (EXISTS (
    SELECT 1 FROM public.carts c
    WHERE c.id = cart_id AND c.user_id = (SELECT auth.uid())
));

-- Order policies
CREATE POLICY orders_read_buyer_or_seller ON public.orders
FOR SELECT TO authenticated
USING (
    buyer_id = (SELECT auth.uid())
    OR EXISTS (
        SELECT 1 FROM public.seller_stores s
        WHERE s.id = orders.seller_store_id AND s.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY order_items_read_participants ON public.order_items
FOR SELECT TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id
    AND (
        o.buyer_id = (SELECT auth.uid())
        OR EXISTS (
            SELECT 1 FROM public.seller_stores s
            WHERE s.id = o.seller_store_id AND s.owner_id = (SELECT auth.uid())
        )
    )
));

-- Subscription read policy
CREATE POLICY subscriptions_read_own ON public.seller_subscriptions
FOR SELECT TO authenticated
USING (EXISTS (
    SELECT 1 FROM public.seller_stores s
    WHERE s.id = seller_store_id AND s.owner_id = (SELECT auth.uid())
));

-- Favourites policies
CREATE POLICY favorites_manage_own ON public.favorites
FOR ALL TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

-- Review policies
CREATE POLICY reviews_read_published ON public.reviews
FOR SELECT TO anon, authenticated
USING (
    is_published = true
    OR buyer_id = (SELECT auth.uid())
);

CREATE POLICY reviews_insert_verified_buyer ON public.reviews
FOR INSERT TO authenticated
WITH CHECK (
    buyer_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1 FROM public.order_items oi
        JOIN public.orders o ON o.id = oi.order_id
        WHERE o.id = reviews.order_id
          AND o.buyer_id = (SELECT auth.uid())
          AND oi.product_id = reviews.product_id
    )
);

-- Grants
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.seller_stores TO anon, authenticated;
GRANT INSERT ON public.seller_stores TO authenticated;
GRANT UPDATE (store_name, slug, description, logo_url, banner_url, city, state, pincode, updated_at)
ON public.seller_stores TO authenticated;

GRANT SELECT ON public.categories TO anon, authenticated;

GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.products TO authenticated;

GRANT SELECT ON public.product_variants, public.product_images TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.product_variants, public.product_images TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.customer_addresses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.carts, public.cart_items TO authenticated;

GRANT SELECT ON public.orders, public.order_items TO authenticated;

GRANT SELECT ON public.seller_subscriptions TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.favorites TO authenticated;
GRANT SELECT, INSERT ON public.reviews TO authenticated;

-- Initial clothing categories
INSERT INTO public.categories (name, slug) VALUES
('Men', 'men'),
('Women', 'women'),
('Kids', 'kids'),
('Footwear', 'footwear'),
('Accessories', 'accessories'),
('Ethnic Wear', 'ethnic-wear'),
('Western Wear', 'western-wear'),
('Sportswear', 'sportswear')
ON CONFLICT (slug) DO NOTHING;
