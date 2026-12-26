-- Add indexes for foreign-key columns flagged by database lint.

CREATE INDEX IF NOT EXISTS cart_items_product_id_idx
    ON public.cart_items (product_id);

CREATE INDEX IF NOT EXISTS cart_items_variant_id_idx
    ON public.cart_items (variant_id);

CREATE INDEX IF NOT EXISTS categories_parent_id_idx
    ON public.categories (parent_id);

CREATE INDEX IF NOT EXISTS favorites_product_id_idx
    ON public.favorites (product_id);

CREATE INDEX IF NOT EXISTS order_items_product_id_idx
    ON public.order_items (product_id);

CREATE INDEX IF NOT EXISTS order_items_variant_id_idx
    ON public.order_items (variant_id);

CREATE INDEX IF NOT EXISTS product_offers_variant_product_fk_idx
    ON public.product_offers (variant_id, product_id);

CREATE INDEX IF NOT EXISTS reviews_buyer_id_idx
    ON public.reviews (buyer_id);

CREATE INDEX IF NOT EXISTS reviews_order_id_idx
    ON public.reviews (order_id);

CREATE INDEX IF NOT EXISTS seller_store_approval_logs_admin_user_id_idx
    ON public.seller_store_approval_logs (admin_user_id);

CREATE INDEX IF NOT EXISTS seller_store_approval_logs_store_id_idx
    ON public.seller_store_approval_logs (store_id);
