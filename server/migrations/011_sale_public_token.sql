-- Public receipt links: a long random token per sale lets a customer open their receipt without logging in.
ALTER TABLE sales ADD COLUMN IF NOT EXISTS public_token varchar(32);
UPDATE sales SET public_token = encode(gen_random_bytes(16), 'hex') WHERE public_token IS NULL;
ALTER TABLE sales ALTER COLUMN public_token SET DEFAULT encode(gen_random_bytes(16), 'hex');
ALTER TABLE sales ALTER COLUMN public_token SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sales_public_token_idx ON sales(public_token);
