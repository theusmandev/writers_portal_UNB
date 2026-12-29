-- ============================================================
--  Writers Portal — Migration 047: Isolated Seasonal Greetings
--  File: supabase/migrations/047_seasonal_greetings.sql
--
--  HOW TO RUN:
--    Supabase Dashboard → SQL Editor → New Query → paste → Run
-- ============================================================

-- 1. Create seasonal_greetings table
CREATE TABLE IF NOT EXISTS public.seasonal_greetings (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_key    text        NOT NULL UNIQUE,
  name            text        NOT NULL,
  is_active       boolean     NOT NULL DEFAULT false,
  theme_id        text        NOT NULL DEFAULT 'new_year_gold'
    CHECK (theme_id IN ('new_year_gold', 'festive_emerald', 'literary_parchment')),
  animation_style text        NOT NULL DEFAULT 'confetti'
    CHECK (animation_style IN ('confetti', 'sparkles', 'none')),
  eyebrow         text        NOT NULL DEFAULT '',
  title           text        NOT NULL,
  message         text        NOT NULL,
  signature       text        NOT NULL DEFAULT '',
  cta_label       text        NOT NULL DEFAULT 'شکریہ، آگے بڑھیں',
  starts_at       timestamptz NULL,
  ends_at         timestamptz NULL,
  display_version integer     NOT NULL DEFAULT 1,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT seasonal_greetings_schedule_valid
    CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

-- Index for fast active greeting lookup
CREATE INDEX IF NOT EXISTS idx_seasonal_greetings_active_updated
  ON public.seasonal_greetings (is_active, updated_at DESC);

-- 2. updated_at trigger
CREATE OR REPLACE FUNCTION public.touch_seasonal_greetings_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seasonal_greetings_updated_at ON public.seasonal_greetings;
CREATE TRIGGER trg_seasonal_greetings_updated_at
  BEFORE UPDATE ON public.seasonal_greetings
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_seasonal_greetings_updated_at();

-- 3. Atomic single-active trigger (guarantees at most 1 active greeting at any time)
CREATE OR REPLACE FUNCTION public.enforce_single_active_greeting()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_active = true AND pg_trigger_depth() = 1 THEN
    UPDATE public.seasonal_greetings
       SET is_active = false,
           updated_at = now()
     WHERE is_active = true
       AND id IS DISTINCT FROM NEW.id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_seasonal_greetings_single_active ON public.seasonal_greetings;
CREATE TRIGGER trg_seasonal_greetings_single_active
  BEFORE INSERT OR UPDATE ON public.seasonal_greetings
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_single_active_greeting();

-- 4. Row Level Security
ALTER TABLE public.seasonal_greetings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read active seasonal greeting" ON public.seasonal_greetings;
CREATE POLICY "Public can read active seasonal greeting"
  ON public.seasonal_greetings
  FOR SELECT
  TO public
  USING (
    is_active = true
    AND (starts_at IS NULL OR starts_at <= now())
    AND (ends_at IS NULL OR ends_at >= now())
  );

DROP POLICY IF EXISTS "Authenticated admins can manage seasonal greetings" ON public.seasonal_greetings;
CREATE POLICY "Authenticated admins can manage seasonal greetings"
  ON public.seasonal_greetings
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Pre-seed New Year 2027 (inactive by default so Admin can preview and activate with 1 click)
INSERT INTO public.seasonal_greetings (
  campaign_key,
  name,
  is_active,
  theme_id,
  animation_style,
  eyebrow,
  title,
  message,
  signature,
  cta_label
)
VALUES (
  'new-year-2027',
  'New Year 2027',
  false,
  'new_year_gold',
  'confetti',
  'خوش آمدید 2027!',
  'نیا سال، نئے خواب، نئی تحریریں',
  'قلم کی روشنی کبھی ماند نہ پڑے، خیالوں کے دریچے کبھی بند نہ ہوں، اور آپ کے لفظ ہمیشہ کسی نہ کسی دل تک پہنچتے رہیں۔',
  'اردو ناول بینک',
  'شکریہ، آگے بڑھیں'
)
ON CONFLICT (campaign_key) DO NOTHING;
