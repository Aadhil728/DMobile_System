CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$ BEGIN CREATE TYPE user_role AS ENUM ('admin','manager','cashier','technician'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE inventory_status AS ENUM ('available','reserved','sold','repair','returned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE movement_type AS ENUM ('opening','purchase','sale','return','adjustment','transfer_in','transfer_out'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE sale_status AS ENUM ('draft','completed','held','refunded','cancelled'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE payment_method AS ENUM ('cash','card','bank_transfer','other'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120) NOT NULL, email varchar(180) NOT NULL UNIQUE,
  password_hash text NOT NULL, role user_role NOT NULL DEFAULT 'cashier', is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(100) NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(160) NOT NULL, brand varchar(80), description varchar(300),
  type varchar(80) NOT NULL, barcode varchar(100) NOT NULL UNIQUE, cost_price numeric(12,2) NOT NULL DEFAULT 0 CHECK(cost_price>=0),
  selling_price numeric(12,2) NOT NULL CHECK(selling_price>=0), imei_tracked boolean NOT NULL DEFAULT false,
  category_id uuid REFERENCES categories(id), is_active boolean NOT NULL DEFAULT true, created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_search_idx ON products USING gin(to_tsvector('simple',coalesce(name,'')||' '||coalesce(brand,'')||' '||coalesce(barcode,'')));
CREATE TABLE IF NOT EXISTS inventory_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), product_id uuid NOT NULL REFERENCES products(id), imei varchar(30) UNIQUE,
  serial_number varchar(100) UNIQUE, status inventory_status NOT NULL DEFAULT 'available', cost_price numeric(12,2) CHECK(cost_price>=0),
  received_at timestamptz NOT NULL DEFAULT now(), sold_at timestamptz, CHECK(imei IS NOT NULL OR serial_number IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS stock_movements (
  id bigserial PRIMARY KEY, product_id uuid NOT NULL REFERENCES products(id), inventory_unit_id uuid REFERENCES inventory_units(id),
  quantity integer NOT NULL CHECK(quantity<>0), movement_type movement_type NOT NULL, reference_type varchar(50), reference_id uuid,
  notes varchar(300), created_by uuid REFERENCES users(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS stock_movements_product_idx ON stock_movements(product_id,created_at DESC);
CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name varchar(120), phone varchar(40), email varchar(180),
  created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(phone)
);
CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sale_number bigserial UNIQUE, customer_id uuid REFERENCES customers(id),
  status sale_status NOT NULL DEFAULT 'draft', subtotal numeric(12,2) NOT NULL DEFAULT 0, tax_amount numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0, created_by uuid NOT NULL REFERENCES users(id), completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id), inventory_unit_id uuid REFERENCES inventory_units(id), quantity integer NOT NULL CHECK(quantity>0),
  unit_price numeric(12,2) NOT NULL CHECK(unit_price>=0), tax_amount numeric(12,2) NOT NULL DEFAULT 0, line_total numeric(12,2) NOT NULL CHECK(line_total>=0)
);
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method payment_method NOT NULL, amount numeric(12,2) NOT NULL CHECK(amount>0), reference varchar(120), created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_logs (
  id bigserial PRIMARY KEY, user_id uuid REFERENCES users(id), action varchar(80) NOT NULL, entity_type varchar(80) NOT NULL,
  entity_id text, before_data jsonb, after_data jsonb, ip_address inet, created_at timestamptz NOT NULL DEFAULT now()
);
