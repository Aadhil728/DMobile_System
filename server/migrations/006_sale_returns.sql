-- Refunds / returns. A sale stays 'completed'; what was refunded is derived from these tables.
CREATE TABLE IF NOT EXISTS sale_returns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number bigserial UNIQUE,
  sale_id uuid NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  method payment_method NOT NULL,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  reason varchar(300) NOT NULL DEFAULT '',
  restock boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sale_returns_sale_idx ON sale_returns(sale_id);

CREATE TABLE IF NOT EXISTS sale_return_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id uuid NOT NULL REFERENCES sale_returns(id) ON DELETE CASCADE,
  sale_item_id uuid NOT NULL REFERENCES sale_items(id),
  quantity integer NOT NULL CHECK (quantity > 0),
  amount numeric(12,2) NOT NULL CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS sale_return_items_item_idx ON sale_return_items(sale_item_id);
