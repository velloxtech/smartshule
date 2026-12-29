ALTER TABLE transport_enrollments
  ADD COLUMN IF NOT EXISTS full_amount NUMERIC(12,2);

UPDATE transport_enrollments
SET full_amount = amount
WHERE full_amount IS NULL;

ALTER TABLE transport_enrollments
  ALTER COLUMN full_amount SET DEFAULT 0,
  ALTER COLUMN full_amount SET NOT NULL;

ALTER TABLE transport_enrollments
  ADD COLUMN IF NOT EXISTS transport_direction VARCHAR(20) NOT NULL DEFAULT 'TWO_WAY';
