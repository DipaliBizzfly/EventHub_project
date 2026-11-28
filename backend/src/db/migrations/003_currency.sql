-- Migration 003: Add currency column to events table
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS currency VARCHAR(10) NOT NULL DEFAULT 'USD';

-- Optional: add check constraint to ensure only supported currencies
ALTER TABLE events 
DROP CONSTRAINT IF EXISTS chk_event_currency;

ALTER TABLE events 
ADD CONSTRAINT chk_event_currency CHECK (currency IN ('USD', 'INR'));
