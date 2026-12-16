DO $$ BEGIN
  CREATE TYPE repair_status AS ENUM ('received','diagnosing','awaiting_parts','in_repair','ready_for_pickup','completed','collected','cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE repair_priority AS ENUM ('normal','high','urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS repair_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number bigserial UNIQUE,
  customer_id uuid REFERENCES customers(id),
  customer_name varchar(120) NOT NULL,
  customer_phone varchar(40) NOT NULL,
  device_model varchar(160) NOT NULL,
  imei_or_serial varchar(100) NOT NULL,
  reported_issue varchar(500) NOT NULL,
  diagnosis varchar(1000),
  status repair_status NOT NULL DEFAULT 'received',
  priority repair_priority NOT NULL DEFAULT 'normal',
  technician_id uuid REFERENCES users(id),
  estimated_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (estimated_fee >= 0),
  final_fee numeric(12,2) CHECK (final_fee >= 0),
  promised_at date,
  completed_at timestamptz,
  collected_at timestamptz,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS repair_tickets_status_idx ON repair_tickets(status, promised_at);
CREATE INDEX IF NOT EXISTS repair_tickets_search_idx ON repair_tickets USING gin(
  to_tsvector('simple', coalesce(customer_name,'') || ' ' || coalesce(customer_phone,'') || ' ' || coalesce(device_model,'') || ' ' || coalesce(imei_or_serial,''))
);

CREATE TABLE IF NOT EXISTS repair_status_history (
  id bigserial PRIMARY KEY,
  repair_ticket_id uuid NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  from_status repair_status,
  to_status repair_status NOT NULL,
  note varchar(500),
  changed_by uuid REFERENCES users(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS repair_parts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  repair_ticket_id uuid NOT NULL REFERENCES repair_tickets(id) ON DELETE CASCADE,
  product_id uuid REFERENCES products(id),
  description varchar(200) NOT NULL,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_cost numeric(12,2) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
