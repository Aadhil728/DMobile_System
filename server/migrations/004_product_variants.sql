-- A product (iPhone 16 Pro) now owns sellable variants (256GB · Natural Titanium).
-- Barcode, prices and stock live on the variant.
CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  label varchar(200) NOT NULL DEFAULT '',
  options jsonb NOT NULL DEFAULT '{}'::jsonb,
  barcode varchar(100) NOT NULL UNIQUE,
  cost_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  selling_price numeric(12,2) NOT NULL DEFAULT 0 CHECK (selling_price >= 0),
  image_path varchar(200),
  position integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_variants_product_idx ON product_variants(product_id);

ALTER TABLE products ADD COLUMN IF NOT EXISTS option_names text[] NOT NULL DEFAULT '{}';
ALTER TABLE products ALTER COLUMN barcode DROP NOT NULL;
ALTER TABLE products ALTER COLUMN selling_price SET DEFAULT 0;
ALTER TABLE stock_movements ADD COLUMN IF NOT EXISTS variant_id uuid REFERENCES product_variants(id);
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS variant_id uuid REFERENCES product_variants(id);

-- Every existing product becomes a product with one default variant.
INSERT INTO product_variants(product_id, label, options, barcode, cost_price, selling_price, is_active)
SELECT p.id, '', '{}'::jsonb, p.barcode, p.cost_price, p.selling_price, p.is_active
FROM products p
WHERE p.barcode IS NOT NULL AND NOT EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id);

UPDATE stock_movements sm SET variant_id = (SELECT v.id FROM product_variants v WHERE v.product_id = sm.product_id ORDER BY v.created_at LIMIT 1) WHERE sm.variant_id IS NULL;
UPDATE sale_items si SET variant_id = (SELECT v.id FROM product_variants v WHERE v.product_id = si.product_id ORDER BY v.created_at LIMIT 1) WHERE si.variant_id IS NULL;
UPDATE products SET barcode = NULL WHERE id IN (SELECT product_id FROM product_variants);

ALTER TABLE stock_movements ALTER COLUMN variant_id SET NOT NULL;
ALTER TABLE sale_items ALTER COLUMN variant_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS stock_movements_variant_idx ON stock_movements(variant_id);
