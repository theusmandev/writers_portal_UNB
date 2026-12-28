-- ============================================================
--  Writers Portal — Migration 045: Privacy-Safe Writer Lookup & Non-Destructive Writer Upsert
--  File: supabase/migrations/045_safe_writer_profile_upsert.sql
--
--  HOW TO RUN:
--    Supabase Dashboard → SQL Editor → New Query → paste → Run
-- ============================================================

-- 1. Privacy-safe writer lookup for email-first submission form
DROP FUNCTION IF EXISTS public.get_writer_info_by_email(text);

CREATE FUNCTION public.get_writer_info_by_email(p_email text)
RETURNS TABLE (
  full_name         text,
  pen_name          text,
  bio               text,
  social_media_link text,
  location          text,
  has_whatsapp      boolean,
  whatsapp_masked   text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_email IS NULL OR trim(p_email) = '' THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    w.full_name,
    w.pen_name,
    w.bio,
    w.social_media_link,
    w.location,
    (NULLIF(trim(COALESCE(w.whatsapp, '')), '') IS NOT NULL) AS has_whatsapp,
    CASE
      WHEN NULLIF(trim(COALESCE(w.whatsapp, '')), '') IS NULL THEN NULL
      WHEN length(regexp_replace(w.whatsapp, '\D', '', 'g')) <= 4 THEN '••••'
      ELSE '••••••' || right(regexp_replace(w.whatsapp, '\D', '', 'g'), 4)
    END AS whatsapp_masked
  FROM public.writers w
  WHERE lower(trim(w.email)) = lower(trim(p_email))
  ORDER BY w.registration_date ASC
  LIMIT 1;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_writer_info_by_email(text) TO anon, authenticated;

-- 2. Case-safe, non-destructive submit_novel upsert
DROP FUNCTION IF EXISTS public.submit_novel(
  text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer
);

CREATE FUNCTION public.submit_novel(
  p_full_name                text,
  p_pen_name                 text,
  p_email                    text,
  p_whatsapp                 text,
  p_bio                      text    DEFAULT NULL,
  p_social_media_link        text    DEFAULT NULL,
  p_location                 text    DEFAULT NULL,
  p_novel_title              text    DEFAULT '',
  p_genre                    text    DEFAULT NULL,
  p_novel_status             text    DEFAULT NULL,
  p_language                 text    DEFAULT 'Urdu',
  p_description              text    DEFAULT NULL,
  p_manuscript_drive_url     text    DEFAULT NULL,
  p_manuscript_drive_file_id text    DEFAULT NULL,
  p_cover_drive_url          text    DEFAULT NULL,
  p_cover_drive_file_id      text    DEFAULT NULL,
  p_episode_count            integer DEFAULT NULL,
  p_update_writer            boolean DEFAULT true
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_email           text;
  v_writer_id       uuid;
  v_year            text;
  v_max_num         integer;
  v_code            text;
  v_submission_date timestamptz;
  v_submission_id   uuid;
  i                 integer;
BEGIN
  -- Normalize and validate required submission fields
  v_email := lower(trim(COALESCE(p_email, '')));
  IF v_email = '' THEN
    RAISE EXCEPTION 'Email is required';
  END IF;
  IF trim(COALESCE(p_novel_title, '')) = '' THEN
    RAISE EXCEPTION 'Novel title is required';
  END IF;

  -- Validate episode count for ongoing novels (lowered from 5 to 3 in 044)
  IF p_novel_status = 'Ongoing' THEN
    IF is_episode_minimum_exception(v_email) THEN
      IF p_episode_count IS NULL OR p_episode_count < 1 THEN
        RAISE EXCEPTION 'At least 1 episode is required for an ongoing novel submission.';
      END IF;
    ELSE
      IF p_episode_count IS NULL OR p_episode_count < 3 THEN
        RAISE EXCEPTION 'At least 3 episodes are required for an ongoing novel submission.';
      END IF;
    END IF;
  END IF;

  -- Case-insensitive writer lookup
  SELECT id
    INTO v_writer_id
    FROM public.writers
   WHERE lower(trim(email)) = v_email
   ORDER BY registration_date ASC
   LIMIT 1;

  IF v_writer_id IS NULL THEN
    -- Branch A — New Writer
    IF trim(COALESCE(p_full_name, '')) = '' THEN
      RAISE EXCEPTION 'Full name is required';
    END IF;
    IF trim(COALESCE(p_pen_name, '')) = '' THEN
      RAISE EXCEPTION 'Pen name is required';
    END IF;
    IF trim(COALESCE(p_whatsapp, '')) = '' THEN
      RAISE EXCEPTION 'WhatsApp number is required';
    END IF;

    INSERT INTO public.writers (
      full_name, pen_name, email, whatsapp, bio, social_media_link, location
    )
    VALUES (
      trim(p_full_name),
      trim(p_pen_name),
      v_email,
      trim(p_whatsapp),
      NULLIF(trim(COALESCE(p_bio, '')), ''),
      NULLIF(trim(COALESCE(p_social_media_link, '')), ''),
      NULLIF(trim(COALESCE(p_location, '')), '')
    )
    RETURNING id INTO v_writer_id;

  ELSIF COALESCE(p_update_writer, true) = true THEN
    -- Branch C — Existing Writer with explicit update (non-destructive merge)
    UPDATE public.writers
       SET full_name         = COALESCE(NULLIF(trim(COALESCE(p_full_name, '')), ''), full_name),
           pen_name          = COALESCE(NULLIF(trim(COALESCE(p_pen_name, '')), ''), pen_name),
           whatsapp          = COALESCE(NULLIF(trim(COALESCE(p_whatsapp, '')), ''), whatsapp),
           bio               = COALESCE(NULLIF(trim(COALESCE(p_bio, '')), ''), bio),
           social_media_link = COALESCE(NULLIF(trim(COALESCE(p_social_media_link, '')), ''), social_media_link),
           location          = COALESCE(NULLIF(trim(COALESCE(p_location, '')), ''), location)
     WHERE id = v_writer_id;
  END IF;
  -- Branch B — Existing Writer with p_update_writer = false: skip writers update completely.

  -- Check for duplicate title
  IF EXISTS (
    SELECT 1 FROM public.submissions
    WHERE writer_id = v_writer_id
      AND lower(trim(novel_title)) = lower(trim(p_novel_title))
  ) THEN
    RAISE EXCEPTION 'You have already submitted a novel with this title.';
  END IF;

  -- Generate code using MAX instead of COUNT to prevent collisions on delete
  v_year := date_part('year', now())::text;
  SELECT COALESCE(MAX(
    substring(submission_code from '^UNB-' || v_year || '-([0-9]+)$')::integer
  ), 0) INTO v_max_num
  FROM public.submissions
  WHERE submission_code LIKE 'UNB-' || v_year || '-%';

  v_code := 'UNB-' || v_year || '-' || lpad((v_max_num + 1)::text, 4, '0');

  v_submission_date := now();

  -- Insert submission
  INSERT INTO public.submissions (
    submission_code, writer_id, novel_title, genre, novel_status, language,
    description, current_status, current_stage, submission_date,
    manuscript_drive_url, manuscript_drive_file_id,
    cover_drive_url, cover_drive_file_id, episode_count
  )
  VALUES (
    v_code, v_writer_id, p_novel_title, p_genre, p_novel_status, p_language,
    p_description, 'Received', 'Submission Confirmation', v_submission_date,
    p_manuscript_drive_url, p_manuscript_drive_file_id,
    p_cover_drive_url, p_cover_drive_file_id, p_episode_count
  )
  RETURNING id INTO v_submission_id;

  -- Initialize episode rows
  IF p_novel_status = 'Ongoing' AND p_episode_count IS NOT NULL AND p_episode_count > 0 THEN
    FOR i IN 1..p_episode_count LOOP
      INSERT INTO public.episodes (submission_id, episode_number, upload_failed)
      VALUES (v_submission_id, i, NULL);
    END LOOP;
  END IF;

  RETURN json_build_object(
    'submission_code',  v_code,
    'submission_date',  v_submission_date,
    'current_status',   'Received',
    'current_stage',    'Submission Confirmation'
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_novel(
  text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, text, integer, boolean
) TO anon, authenticated;
