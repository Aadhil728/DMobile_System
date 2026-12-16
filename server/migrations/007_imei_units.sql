-- IMEI-tracked stock: every physical phone is a row in inventory_units (created in migration 001, unused until now).
-- Stock is still SUM(stock_movements); each unit received/sold/returned also writes a +1/-1 movement that points at the unit.
ALTER TABLE inventory_units ADD COLUMN IF NOT EXISTS variant_id uuid REFERENCES product_variants(id);
ALTER TABLE inventory_units ADD COLUMN IF NOT EXISTS sale_item_id uuid REFERENCES sale_items(id);
ALTER TABLE inventory_units ADD COLUMN IF NOT EXISTS received_by uuid REFERENCES users(id);
CREATE INDEX IF NOT EXISTS inventory_units_variant_idx ON inventory_units(variant_id, status);
-- Copy of the unit's IMEI on the sale line, so receipts and warranty lookups never depend on the unit row.
ALTER TABLE sale_items ADD COLUMN IF NOT EXISTS imei varchar(30);
CREATE INDEX IF NOT EXISTS sale_items_imei_idx ON sale_items(imei) WHERE imei IS NOT NULL;
