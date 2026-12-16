-- Fields the POS frontend needs that the first schema did not have.
ALTER TABLE products ADD COLUMN IF NOT EXISTS category varchar(80);
ALTER TABLE products ADD COLUMN IF NOT EXISTS publish boolean NOT NULL DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_path varchar(200);
ALTER TABLE sales ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0);
ALTER TABLE repair_tickets ADD COLUMN IF NOT EXISTS technician_name varchar(80);
CREATE INDEX IF NOT EXISTS sales_completed_idx ON sales(completed_at) WHERE status = 'completed';
