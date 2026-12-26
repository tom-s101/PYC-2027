-- 03-meal-redemptions.sql
-- Table for the meal QR system (meal.html + meal-redeem function).
-- One row per person per meal; the unique rule stops a second plate.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.meal_redemptions (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id     uuid NOT NULL REFERENCES public.registrations(id) ON DELETE CASCADE,
  confirmation_number text NOT NULL,
  meal_slot           text NOT NULL,          -- e.g. 'D1-LUNCH'
  meal_plan           text,                   -- vegan | vegetarian (copied for the kitchen count)
  redeemed_at         timestamptz NOT NULL DEFAULT now(),
  redeemed_by         text                    -- admin username that scanned
);

CREATE UNIQUE INDEX IF NOT EXISTS meal_redemptions_once
  ON public.meal_redemptions (registration_id, meal_slot);
CREATE INDEX IF NOT EXISTS meal_redemptions_slot_idx
  ON public.meal_redemptions (meal_slot);

-- Only the server (service key) reads/writes this table.
ALTER TABLE public.meal_redemptions ENABLE ROW LEVEL SECURITY;
