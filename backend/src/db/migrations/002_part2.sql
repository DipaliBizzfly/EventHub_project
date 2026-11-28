-- Migration 002: Add cancellation_cutoff_enabled to events
ALTER TABLE events 
ADD COLUMN IF NOT EXISTS cancellation_cutoff_enabled BOOLEAN NOT NULL DEFAULT TRUE;
