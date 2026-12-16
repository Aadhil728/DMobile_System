-- WhatsApp orders: logged by staff or sent from the public order link. Stock is reserved while an order is
-- confirmed / ready (see whatsapp_order_items), and released when it is completed at the POS or cancelled.
CREATE TABLE IF NOT EXISTS whatsapp_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number bigserial UNIQUE,
  source varchar(10) NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','link')),
  status varchar(12) NOT NULL DEFAULT 'new' CHECK (status IN ('new','confirmed','ready','completed','cancelled')),
  customer_name varchar(120) NOT NULL,
  customer_phone varchar(40) NOT NULL,
  fulfilment varchar(10) NOT NULL DEFAULT 'pickup' CHECK (fulfilment IN ('pickup','delivery')),
  address varchar(300) NOT NULL DEFAULT '',
  delivery_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (delivery_fee >= 0),
  notes varchar(500) NOT NULL DEFAULT '',
  cancel_reason varchar(300),
  subtotal numeric(12,2) NOT NULL DEFAULT 0,
  total numeric(12,2) NOT NULL DEFAULT 0,
  sale_id uuid REFERENCES sales(id),
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  completed_at timestamptz
);
CREATE INDEX IF NOT EXISTS whatsapp_orders_status_idx ON whatsapp_orders(status, created_at DESC);
CREATE TABLE IF NOT EXISTS whatsapp_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES whatsapp_orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id),
  variant_id uuid NOT NULL REFERENCES product_variants(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price numeric(12,2) NOT NULL CHECK (unit_price >= 0)
);
CREATE INDEX IF NOT EXISTS whatsapp_order_items_variant_idx ON whatsapp_order_items(variant_id);
CREATE INDEX IF NOT EXISTS whatsapp_order_items_order_idx ON whatsapp_order_items(order_id);
