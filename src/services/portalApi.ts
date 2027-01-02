/**
 * Service layer — the ONLY place that knows how the portal talks to a backend.
 *
 * With Supabase configured (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY set),
 * all operations use Supabase. File uploads optionally go to Google Drive via
 * VITE_PORTAL_API_URL (Apps Script) — if not set, submissions save without
 * Drive links (graceful degradation).
 *
 * Without Supabase credentials the app falls back to "demo mode":
 * submissions are stored in localStorage so the flow can be previewed.
 */
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type { SubmissionStatus } from "@/data/content";
import type {
  WriterRow,
  SubmissionRow,
  PublicWriterRow,
  SiteSettingsRow,
  FeaturedWriterPublic,
  WriterDashboardData,
  WriterSpotlightRow,
  EmailBroadcastLogRow,
  EmailBroadcastLogInsert,
} from "@/lib/supabase.types";

// ── Helpers ───────────────────────────────────────────────────────────────────

function getErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof err.message === "string") {
    return err.message || fallback;
  }
  return fallback;
}

// ── Public Types ──────────────────────────────────────────────────────────────

export type SubmissionInput = {
  fullName: string;
  penName: string;
  email: string;
  whatsapp?: string | undefined;
  location?: string | undefined;
  bio?: string | undefined;
  socialMediaLink?: string | undefined;
  novelTitle: string;
  genre: string;
  novelStatus: "Complete" | "Ongoing";
  language: string;
  synopsis: string;
  manuscriptName?: string | undefined;
  coverName?: string | undefined;
  /** Actual File object for Drive upload (optional) */
  manuscriptFile?: File | undefined;
  /** Actual File object for Drive upload (optional) */
  coverFile?: File | undefined;
  episodeCount?: number | undefined;
  updateWriter?: boolean | undefined;
};

export type WriterLookupResult =
  | {
      found: true;
      fullName: string;
      penName: string;
      bio: string;
      socialMediaLink: string;
      location: string;
      hasWhatsapp: boolean;
      whatsappMasked: string;
    }
  | {
      found: false;
    };

export type SubmissionRecord = {
  submissionId: string;
  email: string;
  novelTitle: string;
  penName: string;
  genre: string;
  submittedAt: string;
  lastUpdated: string;
  status: SubmissionStatus;
  stage: string;
  note?: string | undefined; // admin_notes — internal update message
  statusNote?: string | undefined; // status_note — reason for Rejected / Action Required
  publishedUrl?: string | undefined;
  resolvedPublishedUrl?: string | undefined;
  hasResponse?: boolean; // whether writer has already submitted a response
  manuscriptUrl?: string | null;
  coverUrl?: string | null;
  manuscriptUploadFailed?: boolean;
  coverUploadFailed?: boolean;
  novelStatus?: string | undefined;
  isCompleted?: boolean;
  episodeCount?: number | undefined;
  episodes?:
    | Array<{
        episode_number: number;
        upload_failed: boolean;
        drive_url?: string | null;
        published?: boolean;
      }>
    | undefined;
  estimatedPublishAt?: string | null;
};

export type ApiResult<T> = { success: true; data: T } | { success: false; error: string };

export type WriterSubmissionSummary = {
  submission_code: string;
  novel_title: string;
  genre: string | null;
  novel_status: string | null;
  current_status: string;
  submission_date: string;
  last_updated: string;
  published_url: string | null;
  resolved_published_url: string | null;
  manuscript_drive_url: string | null;
  cover_drive_url: string | null;
  manuscript_upload_failed: boolean;
  cover_upload_failed: boolean;
  full_name?: string;
  estimated_publish_at?: string | null;
};

export type WriterDetailWithSubmissions = WriterRow & {
  submissions: SubmissionRow[];
};

// Admin-facing types
export type AdminSubmission = SubmissionRow & {
  writers: Pick<WriterRow, "full_name" | "pen_name" | "email" | "whatsapp" | "bio"> | null;
};

export type SiteSettings = {
  submissions_paused: boolean;
  pause_message: string | null;
  preferred_publish_site?: "unb" | "ufb";
  support_email?: string;
  main_website_url?: string;
  instagram_handle?: string;
  instagram_url?: string;
  show_floating_widget?: boolean;
  trustpilot_url?: string;
  show_trustpilot?: boolean;
};

export type ContactAndWidgetSettings = {
  support_email: string;
  main_website_url: string;
  instagram_handle: string;
  instagram_url: string;
  show_floating_widget: boolean;
  trustpilot_url?: string;
  show_trustpilot?: boolean;
};

export type NotificationSettings = {
  notification_enabled: boolean;
  notification_message: string | null;
  notification_link_url: string | null;
  notification_link_text: string | null;
  notification_version: number;
  custom_head_code?: string | null;
};

// ── Internal: demo-mode store ─────────────────────────────────────────────────

const STORE_KEY = "unb-portal-submissions";

function readStore(): SubmissionRecord[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? "[]") as SubmissionRecord[];
  } catch {
    return [];
  }
}

function writeStore(rows: SubmissionRecord[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORE_KEY, JSON.stringify(rows));
}

function nextDemoId(rows: SubmissionRecord[]) {
  const year = new Date().getFullYear();
  const count = rows.filter((r) => r.submissionId.includes(`-${year}-`)).length + 1;
  return `UNB-${year}-${String(count).padStart(4, "0")}`;
}

// ── Public: uploadFileToScript ───────────────────────────────────────────────
// Converts a File object to base64 and POSTs it to the Google Apps Script Web App.
// Returns the file details on success.

export interface UploadFileResponse {
  success: boolean;
  fileId?: string;
  fileUrl?: string;
  downloadUrl?: string;
  error?: string;
}

export async function uploadFileToScript(
  submissionCode: string,
  fileType: "manuscript" | "cover" | "image" | "episode",
  file: File,
  signal?: AbortSignal,
  episodeNumber?: number,
): Promise<UploadFileResponse> {
  const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
  if (!scriptUrl) {
    return {
      success: false,
      error: "Google Apps Script API URL (VITE_PORTAL_API_URL) is not configured.",
    };
  }

  // Convert File to base64
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Strip "data:...;base64," prefix
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "uploadFile",
        submissionCode,
        fileType,
        fileName: file.name,
        mimeType: file.type,
        base64Data,
        episodeNumber,
      }),
      ...(signal ? { signal } : {}),
    });

    if (!res.ok) {
      return { success: false, error: `Server responded with status ${res.status}` };
    }

    const data = await res.json();
    if (!data.success) {
      return { success: false, error: data.error || "Upload failed." };
    }

    return {
      success: true,
      fileId: data.fileId,
      fileUrl: data.fileUrl,
      downloadUrl: data.downloadUrl,
    };
  } catch (err: unknown) {
    if (err instanceof Error && err.name === "AbortError") {
      return { success: false, error: "Upload timed out" };
    }
    return {
      success: false,
      error: getErrorMessage(err, "Failed to communicate with upload service."),
    };
  }
}

// ── Public: renamePostFolder ─────────────────────────────────────────────────
// Sends a request to the Apps Script to rename a post's Google Drive folder.

export async function renamePostFolder(token: string, title: string): Promise<ApiResult<null>> {
  const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
  if (!scriptUrl) {
    return { success: false, error: "API URL not configured." };
  }

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "renamePostFolder",
        token,
        title,
      }),
    });

    if (!res.ok) {
      return { success: false, error: `Server responded with status ${res.status}` };
    }

    const data = await res.json();
    if (!data.success) {
      return { success: false, error: data.error || "Rename failed." };
    }

    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to communicate with API.") };
  }
}

// ── Public: updateSubmissionFiles ────────────────────────────────────────────
// Updates the manuscript/cover Drive file references on a submission in Supabase.

export async function updateSubmissionFiles(
  submissionCode: string,
  files: {
    manuscriptUrl?: string;
    manuscriptId?: string;
    coverUrl?: string;
    coverId?: string;
    manuscriptUploadFailed?: boolean;
    coverUploadFailed?: boolean;
  },
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    // Demo mode: update local store
    await new Promise((r) => setTimeout(r, 200));
    const all = readStore();
    const idx = all.findIndex((r) => r.submissionId === submissionCode);
    if (idx !== -1) {
      if (files.manuscriptUrl !== undefined) all[idx]!.manuscriptUrl = files.manuscriptUrl;
      if (files.coverUrl !== undefined) all[idx]!.coverUrl = files.coverUrl;
      if (files.manuscriptUploadFailed !== undefined)
        all[idx]!.manuscriptUploadFailed = files.manuscriptUploadFailed;
      if (files.coverUploadFailed !== undefined)
        all[idx]!.coverUploadFailed = files.coverUploadFailed;
      writeStore(all);
    }
    return { success: true, data: null };
  }
  try {
    const { error } = await supabase.rpc("update_submission_files", {
      p_submission_code: submissionCode,
      p_manuscript_url: files.manuscriptUrl,
      p_manuscript_id: files.manuscriptId,
      p_cover_url: files.coverUrl,
      p_cover_id: files.coverId,
      p_manuscript_upload_failed: files.manuscriptUploadFailed,
      p_cover_upload_failed: files.coverUploadFailed,
    });

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to update file details in database."),
    };
  }
}

// ── Public: updateEpisodeFile ────────────────────────────────────────────────
// Updates a specific episode's drive url and failure state

export async function updateEpisodeFile(
  episodeId: string,
  updates: { upload_failed: boolean; drive_url: string },
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    return { success: true, data: null };
  }
  try {
    const { error } = await supabase
      .from("episodes")
      .update({
        upload_failed: updates.upload_failed,
        drive_url: updates.drive_url,
      })
      .eq("id", episodeId);

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to update episode in database."),
    };
  }
}

// ── Public: uploadEpisodeFile ────────────────────────────────────────────────

export async function uploadEpisodeFile(
  submissionCode: string,
  episodeNumber: number,
  file: File,
  signal?: AbortSignal,
): Promise<UploadFileResponse> {
  return uploadFileToScript(submissionCode, "episode", file, signal, episodeNumber);
}

// ── Public: saveEpisodeRecord ────────────────────────────────────────────────

export async function saveEpisodeRecord(
  submissionCode: string,
  episodeNumber: number,
  driveUrl: string | null,
  driveFileId: string | null,
  fileName: string | null,
  uploadFailed: boolean,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    // Demo mode: skip local store update for now (or could add logic here)
    await new Promise((r) => setTimeout(r, 200));
    return { success: true, data: null };
  }
  try {
    const { error } = await supabase.rpc("save_episode_record", {
      p_submission_code: submissionCode,
      p_episode_number: episodeNumber,
      p_drive_url: driveUrl,
      p_drive_file_id: driveFileId,
      p_file_name: fileName,
      p_upload_failed: uploadFailed,
    });

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to save episode record.") };
  }
}

// ── Public: addEpisodesToSubmission ──────────────────────────────────────────

export async function addEpisodesToSubmission(
  submissionCode: string,
  email: string,
  episodeFiles: Array<{
    driveUrl: string | null;
    driveFileId: string | null;
    fileName: string | null;
    uploadFailed: boolean;
  }>,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    // Demo mode fallback
    await new Promise((r) => setTimeout(r, 600));
    return { success: true, data: null };
  }

  try {
    // Process each file sequentially
    for (const file of episodeFiles) {
      const { error } = await supabase.rpc("add_episode_to_submission", {
        p_submission_code: submissionCode.trim().toUpperCase(),
        p_email: email.trim().toLowerCase(),
        p_drive_url: file.driveUrl,
        p_drive_file_id: file.driveFileId,
        p_file_name: file.fileName,
        p_upload_failed: file.uploadFailed,
      });

      if (error) {
        return { success: false, error: error.message };
      }
    }
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to add episodes.") };
  }
}

// ── Public: publishEpisodes ───────────────────────────────────────────────────

export async function publishEpisodes(
  submissionId: string,
  episodeNumbers: number[],
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    // Demo mode fallback
    await new Promise((r) => setTimeout(r, 600));
    return { success: true, data: null };
  }

  try {
    const { error } = await supabase
      .from("episodes")
      .update({ published: true, published_at: new Date().toISOString() })
      .in("episode_number", episodeNumbers)
      .eq("submission_id", submissionId);

    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to publish episodes.") };
  }
}

// ── Public: sendNotificationEmail ────────────────────────────────────────────
// Triggers an email notification via Google Apps Script Web App.

export interface EmailPayload {
  writerEmail: string;
  writerName: string;
  novelTitle: string;
  submissionCode: string;
  statusNote?: string;
  publishedUrl?: string;
  missingFiles?: string;
  episodeCount?: number;
  newEpisodesCount?: number;
  episodeNumbers?: string;
  estimatedPublishAt?: string;
}

export async function sendNotificationEmail(
  emailType:
    | "received"
    | "action_required"
    | "rejected"
    | "published"
    | "episodes_added"
    | "episodes_published"
    | "publish_scheduled"
    | "episode_scheduled",
  payload: EmailPayload,
): Promise<ApiResult<null>> {
  const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
  if (!scriptUrl) {
    // Graceful fallback if not configured
    return { success: true, data: null };
  }

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "sendEmail",
        emailType,
        ...payload,
      }),
    });

    if (!res.ok) {
      return { success: false, error: `Server responded with status ${res.status}` };
    }

    const data = await res.json();
    if (!data.success) {
      return { success: false, error: data.message || "Failed to send email notification." };
    }

    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to communicate with email service."),
    };
  }
}

// ── Public: submitNovel ───────────────────────────────────────────────────────

export async function submitNovel(input: SubmissionInput): Promise<ApiResult<SubmissionRecord>> {
  const normalizedEmail = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();
  const penName = (input.penName || input.fullName).trim();
  const whatsapp = input.whatsapp?.trim() || null;
  const bio = input.bio?.trim() || null;
  const socialMediaLink = input.socialMediaLink?.trim() || null;
  const location = input.location?.trim() || null;
  const novelTitle = input.novelTitle.trim();
  const synopsis = input.synopsis.trim() || null;
  const updateWriter = input.updateWriter ?? true;

  // Demo mode fallback
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 700));
    const rows = readStore();
    if (
      rows.some(
        (r) =>
          r.email.trim().toLowerCase() === normalizedEmail &&
          r.novelTitle.trim().toLowerCase() === novelTitle.toLowerCase(),
      )
    ) {
      return {
        success: false,
        error: "You have already submitted a novel with this title from this email address.",
      };
    }
    const now = new Date().toISOString();
    const record: SubmissionRecord = {
      submissionId: nextDemoId(rows),
      email: normalizedEmail,
      novelTitle,
      penName: penName || fullName,
      genre: input.genre,
      submittedAt: now,
      lastUpdated: now,
      status: "Received",
      stage: "Submission Confirmation",
    };
    writeStore([...rows, record]);
    return { success: true, data: record };
  }

  // Supabase path
  try {
    // Call the submit_novel DB function (atomic writer upsert + submission insert)
    // Files are uploaded and references updated post-creation
    const { data, error } = await supabase.rpc("submit_novel", {
      p_full_name: fullName,
      p_pen_name: penName,
      p_email: normalizedEmail,
      p_whatsapp: whatsapp,
      p_bio: bio,
      p_social_media_link: socialMediaLink,
      p_location: location,
      p_novel_title: novelTitle,
      p_genre: input.genre || null,
      p_novel_status: input.novelStatus,
      p_language: input.language ?? "Urdu",
      p_description: synopsis,
      p_manuscript_drive_url: null,
      p_manuscript_drive_file_id: null,
      p_cover_drive_url: null,
      p_cover_drive_file_id: null,
      p_episode_count: input.episodeCount ?? null,
      p_update_writer: updateWriter,
    });

    if (error) {
      // Surface DB-level validation errors (duplicate title, etc.)
      return { success: false, error: error.message };
    }

    const result = data as {
      submission_code: string;
      submission_date: string;
      current_status: string;
      current_stage: string;
    };

    return {
      success: true,
      data: {
        submissionId: result.submission_code,
        email: normalizedEmail,
        novelTitle,
        penName: penName || fullName,
        genre: input.genre,
        submittedAt: result.submission_date,
        lastUpdated: result.submission_date,
        status: result.current_status as SubmissionStatus,
        stage: result.current_stage,
      },
    };
  } catch {
    return { success: false, error: "Network error. Please check your connection and try again." };
  }
}

// ── Public: trackSubmission ───────────────────────────────────────────────────

export async function trackSubmission(
  submissionId: string,
  email: string,
): Promise<ApiResult<SubmissionRecord>> {
  // Demo mode fallback
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 500));
    const match = readStore().find(
      (r) =>
        r.submissionId.trim().toUpperCase() === submissionId.trim().toUpperCase() &&
        r.email.trim().toLowerCase() === email.trim().toLowerCase(),
    );
    if (!match) {
      return {
        success: false,
        error:
          "No submission matches that ID and email address. Please check both and try again — the email must be the one you submitted with.",
      };
    }
    return { success: true, data: match };
  }

  // Supabase path — uses SECURITY DEFINER function, no auth required
  try {
    const { data, error } = await supabase.rpc("get_submission_by_code", {
      p_code: submissionId.trim().toUpperCase(),
      p_email: email.trim().toLowerCase(),
    });

    if (error) {
      return { success: false, error: "Could not reach the server. Please try again." };
    }

    const rows = (data ?? []) as Array<{
      submission_code: string;
      novel_title: string;
      genre: string | null;
      submission_date: string;
      current_status: string;
      current_stage: string | null;
      last_updated: string;
      admin_notes: string | null;
      status_note: string | null;
      published_url: string | null;
      pen_name: string | null;
      full_name: string;
      has_response: boolean;
      manuscript_drive_url: string | null;
      cover_drive_url: string | null;
      manuscript_upload_failed: boolean;
      cover_upload_failed: boolean;
      episode_count: number | null;
      episodes: SubmissionRecord["episodes"] | null;
      estimated_publish_at: string | null;
    }>;

    if (rows.length === 0) {
      return {
        success: false,
        error:
          "No submission matches that ID and email address. Please check both and try again — the email must be the one you submitted with.",
      };
    }

    const row = rows[0]!;
    return {
      success: true,
      data: {
        submissionId: row.submission_code,
        email,
        novelTitle: row.novel_title,
        penName: row.pen_name ?? row.full_name,
        genre: row.genre ?? "",
        submittedAt: row.submission_date,
        lastUpdated: row.last_updated,
        status: row.current_status as SubmissionStatus,
        stage: row.current_stage ?? "",
        note: row.admin_notes ?? undefined,
        statusNote: row.status_note ?? undefined,
        publishedUrl: row.published_url ?? undefined,
        resolvedPublishedUrl: row.resolved_published_url ?? undefined,
        hasResponse: row.has_response,
        manuscriptUrl: row.manuscript_drive_url,
        coverUrl: row.cover_drive_url,
        manuscriptUploadFailed: row.manuscript_upload_failed,
        coverUploadFailed: row.cover_upload_failed,
        novelStatus: row.novel_status,
        isCompleted: row.is_completed ?? false,
        episodeCount: row.episode_count ?? undefined,
        episodes: row.episodes ?? undefined,
        estimatedPublishAt: row.estimated_publish_at ?? null,
      },
    };
  } catch {
    return { success: false, error: "Network error. Please check your connection and try again." };
  }
}

// ── Public: deleteSubmission ──────────────────────────────────────────────────

export async function deleteSubmission(
  submissionId: string,
  submissionCode: string,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    // Demo mode: update local store
    await new Promise((r) => setTimeout(r, 600));
    const all = readStore();
    writeStore(all.filter((s) => s.submissionId !== submissionCode));
    return { success: true, data: null };
  }

  try {
    // 1. Call Apps Script to delete the Drive folder (graceful failure)
    const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
    if (scriptUrl) {
      try {
        const res = await fetch(scriptUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({
            action: "deleteSubmissionFolder",
            submissionCode,
          }),
        });

        if (!res.ok) {
          console.warn(`Drive folder deletion returned status ${res.status}`);
        } else {
          const data = await res.json();
          if (!data.success) {
            console.warn("Drive folder deletion failed:", data.error);
          }
        }
      } catch (err: unknown) {
        console.warn("Error calling Apps Script to delete folder:", getErrorMessage(err, ""));
        // We log the error but still proceed to delete the DB row, as the DB should be the single source of truth.
      }
    }

    // 2. Delete from Supabase (using atomic RPC that also cleans up orphaned writers)
    const { error } = await supabase.rpc("delete_submission_and_cleanup_writer", {
      p_submission_id: submissionId,
    });
    if (error) {
      return { success: false, error: "Database deletion failed: " + error.message };
    }

    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to delete submission."),
    };
  }
}

// ── Public: getPublicWriters ──────────────────────────────────────────────────

export async function getPublicWriters(): Promise<ApiResult<PublicWriterRow[]>> {
  if (!isSupabaseConfigured) return { success: true, data: [] };
  try {
    const { data, error } = await supabase.rpc("get_public_writers");
    if (error) return { success: false, error: error.message };
    return { success: true, data: (data ?? []) as PublicWriterRow[] };
  } catch {
    return { success: false, error: "Could not load writers." };
  }
}

// ── Public: submitResponse ───────────────────────────────────────────────────
// Called by the Action Required response form on the tracking page.
// Verifies submission_code + email server-side before inserting.

export async function submitResponse(
  submissionCode: string,
  email: string,
  responseText: string,
): Promise<ApiResult<null>> {
  // Demo mode: pretend it worked
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 600));
    return { success: true, data: null };
  }
  try {
    const { error } = await supabase.rpc("submit_response", {
      p_submission_code: submissionCode.trim().toUpperCase(),
      p_email: email.trim().toLowerCase(),
      p_response_text: responseText.trim(),
    });
    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Public: getSubmissionsByEmail ─────────────────────────────────────────────
// Returns a list of a writer's submissions using their email address.
// Only returns safe, non-sensitive summary fields.

export async function getSubmissionsByEmail(
  email: string,
): Promise<ApiResult<WriterSubmissionSummary[]>> {
  // Demo mode: read from localStorage
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 500));
    const all = readStore();
    const matches = all
      .filter((r) => r.email.trim().toLowerCase() === email.trim().toLowerCase())
      .map((r) => ({
        submission_code: r.submissionId,
        novel_title: r.novelTitle,
        genre: r.genre || null,
        novel_status: null,
        current_status: r.status,
        submission_date: r.submittedAt,
        last_updated: r.lastUpdated,
        published_url: r.publishedUrl || null,
        resolved_published_url: r.resolvedPublishedUrl || null,
        manuscript_drive_url: r.manuscriptUrl || null,
        cover_drive_url: r.coverUrl || null,
        manuscript_upload_failed: r.manuscriptUploadFailed || false,
        cover_upload_failed: r.coverUploadFailed || false,
      }));
    return { success: true, data: matches };
  }

  try {
    const { data, error } = await supabase.rpc("get_submissions_by_email", {
      p_email: email.trim().toLowerCase(),
    });
    if (error) {
      return { success: false, error: error.message };
    }

    // Explicitly cast the returned array to WriterSubmissionSummary[]
    // Since get_submissions_by_email doesn't currently return the missing fields from the DB view,
    // they will just be undefined. The UI will just not show the Drive missing warnings for email lookups.
    return { success: true, data: (data ?? []) as unknown as WriterSubmissionSummary[] };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Public: getWriterInfoByEmail ─────────────────────────────────────────────
// Looks up an existing writer's privacy-safe profile by email for the
// email-first submission flow (never returns raw WhatsApp numbers).

export async function getWriterInfoByEmail(email: string): Promise<ApiResult<WriterLookupResult>> {
  const normalizedEmail = email.trim().toLowerCase();

  // Demo mode fallback
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 400));
    const all = readStore();
    const match = all.find((r) => r.email.trim().toLowerCase() === normalizedEmail);
    if (match) {
      return {
        success: true,
        data: {
          found: true,
          fullName: match.penName, // In demo mode, fullName isn't always distinct in store
          penName: match.penName,
          bio: "",
          socialMediaLink: "",
          location: "",
          hasWhatsapp: false,
          whatsappMasked: "",
        },
      };
    }
    return { success: true, data: { found: false } };
  }

  try {
    const { data, error } = await supabase.rpc("get_writer_info_by_email", {
      p_email: normalizedEmail,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    const rows = (data ?? []) as Array<{
      full_name: string;
      pen_name: string | null;
      bio: string | null;
      social_media_link: string | null;
      location: string | null;
      has_whatsapp: boolean;
      whatsapp_masked: string | null;
    }>;

    const row = rows[0];
    if (!row) {
      return { success: true, data: { found: false } };
    }

    return {
      success: true,
      data: {
        found: true,
        fullName: row.full_name ?? "",
        penName: row.pen_name ?? "",
        bio: row.bio ?? "",
        socialMediaLink: row.social_media_link ?? "",
        location: row.location ?? "",
        hasWhatsapp: Boolean(row.has_whatsapp),
        whatsappMasked: row.whatsapp_masked ?? "",
      },
    };
  } catch {
    return { success: false, error: "Network error. Please try again." };
  }
}

// ── Admin: Dashboard stats ────────────────────────────────────────────────────

export async function getDashboardStats() {
  const [writersRes, submissionsRes] = await Promise.all([
    supabase.from("writers").select("*", { count: "exact", head: true }),
    supabase.from("submissions").select("current_status"),
  ]);

  const byStatus: Record<string, number> = {};
  for (const row of submissionsRes.data ?? []) {
    byStatus[row.current_status] = (byStatus[row.current_status] ?? 0) + 1;
  }

  return {
    totalWriters: writersRes.count ?? 0,
    totalSubmissions: submissionsRes.data?.length ?? 0,
    byStatus,
  };
}

// ── Admin: Submissions ────────────────────────────────────────────────────────

export async function getSubmissions(statusFilter?: string): Promise<ApiResult<AdminSubmission[]>> {
  try {
    let q = supabase
      .from("submissions")
      .select("*, writers(full_name, pen_name, email, whatsapp, bio)")
      .order("submission_date", { ascending: false });

    if (statusFilter) q = q.eq("current_status", statusFilter);

    const { data, error } = await q;
    if (error) return { success: false, error: error.message };
    return { success: true, data: (data ?? []) as AdminSubmission[] };
  } catch {
    return { success: false, error: "Could not load submissions." };
  }
}

export async function updateSubmissionStatus(
  id: string,
  currentStatus: string,
  options?: {
    adminNotes?: string;
    statusNote?: string | null;
    publishedUrl?: string | null;
  },
): Promise<ApiResult<null>> {
  try {
    const updates: Partial<SubmissionRow> = { current_status: currentStatus };
    if (options?.adminNotes !== undefined) updates.admin_notes = options.adminNotes;
    if (options?.statusNote !== undefined) updates.status_note = options.statusNote;
    if (options?.publishedUrl !== undefined) updates.published_url = options.publishedUrl;

    const { error } = await supabase.from("submissions").update(updates).eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to update submission status."),
    };
  }
}

// ── Site Settings ─────────────────────────────────────────────────────────────

export const defaultSiteSettings: SiteSettingsRow = {
  id: 1,
  submissions_paused: false,
  pause_message: null,
  notification_enabled: false,
  notification_message: null,
  notification_link_url: null,
  notification_link_text: null,
  notification_version: 1,
  custom_head_code: null,
  preferred_publish_site: "unb",
  support_email: "urdunovelbankofficial@gmail.com",
  main_website_url: "https://www.urdunovelbanks.com",
  instagram_handle: "@urdunovelbank",
  instagram_url: "https://www.instagram.com/urdunovelbank",
  show_floating_widget: true,
  trustpilot_url: "https://www.trustpilot.com/review/urdunovelbanks.com",
  show_trustpilot: true,
};

export async function getSiteSettings(): Promise<ApiResult<SiteSettingsRow>> {
  if (!isSupabaseConfigured) {
    return { success: true, data: defaultSiteSettings };
  }

  try {
    const { data, error } = await supabase.from("site_settings").select("*").eq("id", 1).single();

    if (error) {
      if (error.code === "PGRST116") {
        return { success: true, data: defaultSiteSettings };
      }
      return { success: false, error: error.message };
    }

    return {
      success: true,
      data: {
        ...defaultSiteSettings,
        ...data,
      } as SiteSettingsRow,
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to load site settings.") };
  }
}

export async function updateContactAndWidgetSettings(
  settings: ContactAndWidgetSettings,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 400));
    return { success: true, data: null };
  }

  try {
    const { error } = await supabase
      .from("site_settings")
      .update({
        support_email: settings.support_email.trim(),
        main_website_url: settings.main_website_url.trim(),
        instagram_handle: settings.instagram_handle.trim(),
        instagram_url: settings.instagram_url.trim(),
        show_floating_widget: settings.show_floating_widget,
        ...(settings.trustpilot_url !== undefined
          ? { trustpilot_url: settings.trustpilot_url.trim() }
          : {}),
        ...(settings.show_trustpilot !== undefined
          ? { show_trustpilot: settings.show_trustpilot }
          : {}),
      })
      .eq("id", 1);

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to save contact settings.") };
  }
}

export async function getSubmissionSettings(): Promise<ApiResult<SiteSettings>> {
  if (!isSupabaseConfigured) {
    return {
      success: true,
      data: { submissions_paused: false, pause_message: null, preferred_publish_site: "unb" },
    };
  }

  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select("submissions_paused, pause_message, preferred_publish_site")
      .eq("id", 1)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        // No row found, default to false
        return {
          success: true,
          data: { submissions_paused: false, pause_message: null, preferred_publish_site: "unb" },
        };
      }
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to load settings.") };
  }
}

export async function updateSubmissionSettings(
  paused: boolean,
  message: string,
  preferredPublishSite: "unb" | "ufb",
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 400));
    return { success: true, data: null };
  }

  try {
    const { error } = await supabase
      .from("site_settings")
      .update({
        submissions_paused: paused,
        pause_message: message || null,
        preferred_publish_site: preferredPublishSite,
      })
      .eq("id", 1);

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to save settings.") };
  }
}

export async function getNotificationSettings(): Promise<ApiResult<NotificationSettings>> {
  if (!isSupabaseConfigured) {
    return {
      success: true,
      data: {
        notification_enabled: false,
        notification_message: null,
        notification_link_url: null,
        notification_link_text: null,
        notification_version: 1,
        custom_head_code: null,
      },
    };
  }

  try {
    const { data, error } = await supabase
      .from("site_settings")
      .select(
        "notification_enabled, notification_message, notification_link_url, notification_link_text, notification_version, custom_head_code",
      )
      .eq("id", 1)
      .single();

    if (error) {
      if (error.code === "PGRST116") {
        return {
          success: true,
          data: {
            notification_enabled: false,
            notification_message: null,
            notification_link_url: null,
            notification_link_text: null,
            notification_version: 1,
            custom_head_code: null,
          },
        };
      }
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to load notification settings."),
    };
  }
}

export async function updateNotificationSettings(
  enabled: boolean,
  message: string,
  linkUrl: string,
  linkText: string,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 400));
    return { success: true, data: null };
  }

  try {
    const current = await getNotificationSettings();
    let newVersion = 1;

    if (current.success) {
      const c = current.data;
      newVersion = c.notification_version || 1;
      if (
        c.notification_message !== (message || null) ||
        c.notification_link_url !== (linkUrl || null) ||
        c.notification_link_text !== (linkText || null)
      ) {
        newVersion += 1;
      }
    }

    const { error } = await supabase
      .from("site_settings")
      .update({
        notification_enabled: enabled,
        notification_message: message || null,
        notification_link_url: linkUrl || null,
        notification_link_text: linkText || null,
        notification_version: newVersion,
      })
      .eq("id", 1);

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to save notification settings."),
    };
  }
}

export async function updateCustomHeadCode(customHeadCode: string): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) {
    await new Promise((r) => setTimeout(r, 400));
    return { success: true, data: null };
  }

  try {
    const { error } = await supabase
      .from("site_settings")
      .update({
        custom_head_code: customHeadCode || null,
      })
      .eq("id", 1);

    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to save custom head code.") };
  }
}

// ── Admin: Writers ────────────────────────────────────────────────────────────

export async function getWriters(): Promise<ApiResult<WriterRow[]>> {
  try {
    const { data, error } = await supabase
      .from("writers")
      .select("*")
      .order("registration_date", { ascending: false });
    if (error) return { success: false, error: error.message };
    return { success: true, data: (data ?? []) as WriterRow[] };
  } catch {
    return { success: false, error: "Could not load writers." };
  }
}

export type WriterWithCount = WriterRow & { submission_count: number };

export async function getWriterWithSubmissions(
  writerId: string,
): Promise<ApiResult<WriterDetailWithSubmissions>> {
  try {
    const [writerRes, submissionsRes] = await Promise.all([
      supabase.from("writers").select("*").eq("id", writerId).single(),
      supabase
        .from("submissions")
        .select("*")
        .eq("writer_id", writerId)
        .order("submission_date", { ascending: false }),
    ]);

    if (writerRes.error) throw writerRes.error;
    if (submissionsRes.error) throw submissionsRes.error;

    return {
      success: true,
      data: {
        ...(writerRes.data as WriterRow),
        submissions: (submissionsRes.data ?? []) as SubmissionRow[],
      },
    };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load writer detail.") };
  }
}

export async function toggleWriterPublic(id: string, isPublic: boolean): Promise<ApiResult<null>> {
  try {
    const { error } = await supabase.from("writers").update({ is_public: isPublic }).eq("id", id);
    if (error) return { success: false, error: error.message };
    return { success: true, data: null };
  } catch {
    return { success: false, error: "Could not update writer." };
  }
}

export async function setFeaturedWriter(
  writerId: string,
  isFeatured: boolean,
  featuredBio: string,
  featuredSlug: string,
  lookerStudioEmbedUrl: string,
): Promise<ApiResult<null>> {
  try {
    const { error } = await supabase.rpc("admin_set_featured_writer", {
      p_writer_id: writerId,
      p_is_featured: isFeatured,
      p_featured_bio: featuredBio || null,
      p_featured_slug: featuredSlug.trim() || null,
      p_looker_studio_embed_url: lookerStudioEmbedUrl.trim() || null,
    });

    if (error) {
      // Postgres unique violation on featured_slug (error code 23505)
      if (error.code === "23505" && error.message.includes("featured_slug")) {
        return { success: false, error: "__SLUG_COLLISION__" };
      }
      return { success: false, error: error.message };
    }

    return { success: true, data: null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Failed to update featured writer settings."),
    };
  }
}

// ── Public: Posts ─────────────────────────────────────────────────────────────

import type { PostRow } from "@/lib/supabase.types";

export async function getPublishedPosts(): Promise<ApiResult<PostRow[]>> {
  if (!isSupabaseConfigured)
    return {
      success: true,
      data: [
        {
          id: "demo-id",
          title: "سوشل میڈیا لنک — کیوں ضروری ہے؟",
          slug: "social-media-link-importance",
          content:
            "السلام علیکم پیارے لکھاریو! 🌸\n\nآپ نے دیکھا ہوگا کہ سبمیشن فارم میں ہم نے ایک نیا اختیاری خانہ شامل کیا ہے — سوشل میڈیا لنک۔ سوچا آپ کو بتا دیں کہ یہ کیوں رکھا گیا ہے۔ 🤍",
          published: true,
          meta_title: "سوشل میڈیا لنک — کیوں ضروری ہے؟ | Umera Ahmed Novel Bank",
          meta_description:
            "جانیے کہ عمیرہ احمد ناول بینک (UNB) پر اپنا سوشل میڈیا لنک دینا کیوں ضروری ہے۔ یہ آپ کے قارئین سے جڑنے اور اپنی پہچان بنانے کا ایک بہترین ذریعہ ہے۔",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ],
    };
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("published", true)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return { success: true, data: (data ?? []) as PostRow[] };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load posts.") };
  }
}

export async function getPostBySlug(slug: string): Promise<ApiResult<PostRow | null>> {
  if (!isSupabaseConfigured)
    return {
      success: true,
      data: {
        id: "demo-id",
        title: "سوشل میڈیا لنک — کیوں ضروری ہے؟",
        slug: "social-media-link-importance",
        content:
          "السلام علیکم پیارے لکھاریو! 🌸\n\nآپ نے دیکھا ہوگا کہ سبمیشن فارم میں ہم نے ایک نیا اختیاری خانہ شامل کیا ہے — سوشل میڈیا لنک۔ سوچا آپ کو بتا دیں کہ یہ کیوں رکھا گیا ہے۔ 🤍",
        published: true,
        meta_title: "سوشل میڈیا لنک — کیوں ضروری ہے؟ | Umera Ahmed Novel Bank",
        meta_description:
          "جانیے کہ عمیرہ احمد ناول بینک (UNB) پر اپنا سوشل میڈیا لنک دینا کیوں ضروری ہے۔ یہ آپ کے قارئین سے جڑنے اور اپنی پہچان بنانے کا ایک بہترین ذریعہ ہے۔",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      },
    };
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .eq("slug", slug)
      .eq("published", true)
      .maybeSingle();
    if (error) throw error;
    return { success: true, data: data as PostRow | null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load post.") };
  }
}

// ── Admin: Posts ──────────────────────────────────────────────────────────────

export async function getAllPosts(): Promise<ApiResult<PostRow[]>> {
  if (!isSupabaseConfigured) return { success: true, data: [] };
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return { success: true, data: (data ?? []) as PostRow[] };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load posts.") };
  }
}

export async function getAdminPostById(id: string): Promise<ApiResult<PostRow | null>> {
  if (!isSupabaseConfigured) return { success: true, data: null };
  try {
    const { data, error } = await supabase.from("posts").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return { success: true, data: data as PostRow | null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load post.") };
  }
}

export async function createPost(post: Partial<PostRow>): Promise<ApiResult<PostRow>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { data, error } = await supabase.from("posts").insert(post).select().single();
    if (error) throw error;
    return { success: true, data: data as PostRow };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not create post.") };
  }
}

export async function updatePost(id: string, updates: Partial<PostRow>): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase
      .from("posts")
      .update({ ...updates, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not update post.") };
  }
}

export async function deletePost(id: string): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase.from("posts").delete().eq("id", id);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not delete post.") };
  }
}

// ── Episode Minimum Exceptions ────────────────────────────────────────────────
export async function checkEpisodeMinimumException(email: string): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  try {
    const { data, error } = await supabase.rpc("is_episode_minimum_exception", {
      p_email: email,
    });
    if (error) return false;
    return !!data;
  } catch {
    return false;
  }
}

export type EpisodeMinimumException = {
  id: string;
  email: string;
  added_at: string;
  note: string | null;
};

export async function getEpisodeMinimumExceptions(): Promise<ApiResult<EpisodeMinimumException[]>> {
  if (!isSupabaseConfigured) return { success: true, data: [] };
  try {
    const { data, error } = await supabase
      .from("episode_minimum_exceptions")
      .select("*")
      .order("added_at", { ascending: false });
    if (error) throw error;
    return { success: true, data: (data ?? []) as EpisodeMinimumException[] };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load exceptions.") };
  }
}

export async function addEpisodeMinimumException(
  email: string,
  note?: string,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase
      .from("episode_minimum_exceptions")
      .insert({ email: email.trim().toLowerCase(), note: note || null });
    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "This email is already in the exceptions list." };
      }
      throw error;
    }
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not add exception.") };
  }
}

export async function removeEpisodeMinimumException(id: string): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase.from("episode_minimum_exceptions").delete().eq("id", id);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not remove exception.") };
  }
}

// ── Public: Writer Analytics Dashboard (token-gated) ─────────────────────────

/**
 * Fetches a writer's analytics dashboard data using an opaque token.
 * Calls get_writer_dashboard_by_token() which returns ONLY:
 *   full_name, pen_name, looker_studio_embed_url
 * — and returns ZERO ROWS for any invalid/unrecognised token.
 *
 * SECURITY: This function treats all failure modes identically. Whether
 * the token is completely random, slightly wrong, or for an un-featured
 * writer, the caller receives the same null result. The token is never
 * logged or exposed.
 */
export async function getWriterDashboardByToken(
  token: string,
): Promise<ApiResult<WriterDashboardData | null>> {
  if (!isSupabaseConfigured) return { success: true, data: null };
  try {
    const { data, error } = await supabase.rpc("get_writer_dashboard_by_token", { p_token: token });
    if (error) throw error;
    const rows = (data ?? []) as WriterDashboardData[];
    return { success: true, data: rows[0] ?? null };
  } catch {
    // Swallow all errors — no detail surfaced to the caller.
    return { success: true, data: null };
  }
}

// ── Public: Featured Writer ───────────────────────────────────────────────────

/**
 * Fetches a featured writer's public profile by their slug.
 * Calls get_featured_writer_public() which explicitly DOES NOT return
 * dashboard_token or looker_studio_embed_url — those are excluded at
 * the database level (migration 021).
 *
 * Returns null data when the slug is not found or is_featured = false.
 */

export async function getFeaturedWriterBySlug(
  slug: string,
): Promise<ApiResult<FeaturedWriterPublic | null>> {
  if (!isSupabaseConfigured) return { success: true, data: null };
  try {
    const { data, error } = await supabase.rpc("get_featured_writer_public", {
      p_slug: slug,
    });
    if (error) throw error;
    const rows = (data ?? []) as FeaturedWriterPublic[];
    return { success: true, data: rows[0] ?? null };
  } catch (err: unknown) {
    return {
      success: false,
      error: getErrorMessage(err, "Could not load featured writer."),
    };
  }
}

// ── Public: Writer Spotlights (Admin) ─────────────────────────────────────────

export type AdminSpotlight = WriterSpotlightRow & {
  writers: Pick<WriterRow, "id" | "full_name" | "pen_name" | "email"> | null;
};

export async function getAdminSpotlights(): Promise<ApiResult<AdminSpotlight[]>> {
  if (!isSupabaseConfigured) return { success: true, data: [] };
  try {
    const { data, error } = await supabase
      .from("writer_spotlights")
      .select("*, writers(id, full_name, pen_name, email)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return { success: true, data: data as unknown as AdminSpotlight[] };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load spotlights.") };
  }
}

export async function getAdminSpotlightById(id: string): Promise<ApiResult<AdminSpotlight>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { data, error } = await supabase
      .from("writer_spotlights")
      .select("*, writers(id, full_name, pen_name, email)")
      .eq("id", id)
      .single();
    if (error) throw error;
    return { success: true, data: data as unknown as AdminSpotlight };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load spotlight.") };
  }
}

export async function createSpotlight(data: Partial<WriterSpotlightRow>): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase.from("writer_spotlights").insert(data);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to create spotlight.") };
  }
}

export async function updateSpotlight(
  id: string,
  data: Partial<WriterSpotlightRow>,
): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase.from("writer_spotlights").update(data).eq("id", id);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to update spotlight.") };
  }
}

export async function deleteSpotlight(id: string): Promise<ApiResult<null>> {
  if (!isSupabaseConfigured) return { success: false, error: "Demo mode" };
  try {
    const { error } = await supabase.from("writer_spotlights").delete().eq("id", id);
    if (error) throw error;
    return { success: true, data: null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Failed to delete spotlight.") };
  }
}

// ── Public: Writer Spotlights (Public Pages) ──────────────────────────────────

export async function getSpotlightsList() {
  if (!isSupabaseConfigured) return { success: true, data: [] };
  try {
    const { data, error } = await supabase.rpc("get_spotlights_list");
    if (error) throw error;
    return { success: true, data: data || [] };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load spotlights.") };
  }
}

export async function getSpotlightBySlug(slug: string) {
  if (!isSupabaseConfigured) return { success: true, data: null };
  try {
    const { data, error } = await supabase.rpc("get_spotlight_by_slug", {
      p_slug: slug,
    });
    if (error) throw error;
    return { success: true, data: data && data.length > 0 ? data[0] : null };
  } catch (err: unknown) {
    return { success: false, error: getErrorMessage(err, "Could not load spotlight.") };
  }
}

// ── Public: Broadcast Emails & Quota Meter ──────────────────────────────────

export interface BroadcastAttachment {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  driveFileId?: string;
  sizeBytes?: number;
}

export interface BroadcastEmailPayload {
  writerEmail: string;
  writerName?: string;
  subject: string;
  headingEn?: string;
  headingUr?: string;
  bodyEn?: string;
  bodyUr?: string;
  duaUr?: string;
  ctaText?: string;
  ctaUrl?: string;
  attachments?: BroadcastAttachment[];
  bcc?: string[] | undefined;
}

export async function checkEmailQuota(): Promise<{
  remainingQuota: number | null;
  error?: string;
}> {
  const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
  if (!scriptUrl) {
    return {
      remainingQuota: null,
      error: "Google Apps Script API URL (VITE_PORTAL_API_URL) is not configured.",
    };
  }

  try {
    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "checkQuota" }),
    });

    if (!res.ok) {
      return { remainingQuota: null, error: `Server responded with status ${res.status}` };
    }

    const data = await res.json();
    if (!data || !data.success) {
      return { remainingQuota: null, error: data?.error || "Failed to retrieve quota." };
    }

    return {
      remainingQuota: typeof data.remainingQuota === "number" ? data.remainingQuota : null,
    };
  } catch (err: unknown) {
    return {
      remainingQuota: null,
      error: (err as Error)?.message || "Failed to communicate with email service.",
    };
  }
}

export async function sendBroadcastEmailToRecipient(payload: BroadcastEmailPayload): Promise<{
  success: boolean;
  remainingQuota?: number;
  attachedCount?: number;
  attachedFiles?: string[];
  bccCount?: number | undefined;
  error?: string;
}> {
  const scriptUrl = import.meta.env["VITE_PORTAL_API_URL"] as string | undefined;
  if (!scriptUrl) {
    return {
      success: false,
      error: "Google Apps Script API URL (VITE_PORTAL_API_URL) is not configured.",
    };
  }

  try {
    const { bcc, ...restPayload } = payload;
    const requestBody = {
      action: "broadcastEmail",
      ...restPayload,
      ...(bcc && bcc.length > 0 ? { bcc } : {}),
    };

    const res = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(requestBody),
    });

    if (!res.ok) {
      return { success: false, error: `Server responded with status ${res.status}` };
    }

    const data = await res.json();
    if (!data?.success) {
      return {
        success: false,
        remainingQuota: typeof data?.remainingQuota === "number" ? data.remainingQuota : undefined,
        attachedCount: typeof data?.attachedCount === "number" ? data.attachedCount : undefined,
        attachedFiles: Array.isArray(data?.attachedFiles) ? data.attachedFiles : undefined,
        bccCount: typeof data?.bccCount === "number" ? data.bccCount : undefined,
        error: data?.error || "Failed to send broadcast email.",
      };
    }

    return {
      success: true,
      remainingQuota: typeof data.remainingQuota === "number" ? data.remainingQuota : undefined,
      attachedCount: typeof data?.attachedCount === "number" ? data.attachedCount : undefined,
      attachedFiles: Array.isArray(data?.attachedFiles) ? data.attachedFiles : undefined,
      bccCount: typeof data?.bccCount === "number" ? data.bccCount : undefined,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: (err as Error)?.message || "Failed to communicate with email service.",
    };
  }
}

export interface BroadcastRecipient {
  writerId: string;
  email: string;
  displayName: string;
  fullName: string;
  penName: string | null;
  latestNovelTitle: string;
  statuses: string[];
  hasActiveOngoing: boolean;
  hasCompleted: boolean;
  submissionCount: number;
}

export async function getBroadcastRecipients(): Promise<ApiResult<BroadcastRecipient[]>> {
  if (!isSupabaseConfigured) {
    return { success: true, data: [] };
  }

  try {
    const { data: writersData, error: wErr } = await supabase
      .from("writers")
      .select(
        `
        id,
        email,
        full_name,
        pen_name,
        submissions (
          id,
          submission_code,
          novel_title,
          novel_status,
          is_completed,
          current_status,
          submission_date
        )
      `,
      )
      .order("registration_date", { ascending: false });

    if (wErr) throw wErr;

    const emailMap = new Map<string, BroadcastRecipient>();

    for (const w of writersData || []) {
      const email = (w.email || "").trim().toLowerCase();
      if (!email || !email.includes("@")) continue;

      const submissions = (w.submissions || []) as Array<{
        id: string;
        submission_code: string;
        novel_title: string;
        novel_status: string | null;
        is_completed: boolean;
        current_status: string;
        submission_date: string;
      }>;

      // Sort submissions descending by date to find latest
      submissions.sort(
        (a, b) => new Date(b.submission_date).getTime() - new Date(a.submission_date).getTime(),
      );

      const latestTitle = submissions[0]?.novel_title || "your novel";
      const statuses = Array.from(
        new Set(submissions.map((s) => s.current_status).filter(Boolean)),
      );
      const hasActiveOngoing = submissions.some(
        (s) => s.novel_status === "Ongoing" && !s.is_completed,
      );
      const hasCompleted = submissions.some((s) => s.novel_status === "Complete" || s.is_completed);

      if (!emailMap.has(email)) {
        emailMap.set(email, {
          writerId: w.id,
          email: (w.email || "").trim(),
          displayName: (w.pen_name || w.full_name || "Writer").trim(),
          fullName: (w.full_name || "").trim(),
          penName: w.pen_name ? w.pen_name.trim() : null,
          latestNovelTitle: latestTitle,
          statuses,
          hasActiveOngoing,
          hasCompleted,
          submissionCount: submissions.length,
        });
      } else {
        const existing = emailMap.get(email)!;
        existing.submissionCount += submissions.length;
        existing.statuses = Array.from(new Set([...existing.statuses, ...statuses]));
        if (hasActiveOngoing) existing.hasActiveOngoing = true;
        if (hasCompleted) existing.hasCompleted = true;
      }
    }

    return { success: true, data: Array.from(emailMap.values()) };
  } catch (err: unknown) {
    return {
      success: false,
      error: (err as Error)?.message || "Failed to load broadcast recipients.",
    };
  }
}

export async function getBroadcastLogs(): Promise<ApiResult<EmailBroadcastLogRow[]>> {
  if (!isSupabaseConfigured) {
    return { success: true, data: [] };
  }

  try {
    const { data, error } = await supabase
      .from("email_broadcast_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(25);

    if (error) {
      console.warn("Could not load email_broadcast_logs:", error.message);
      return { success: true, data: [] };
    }

    return { success: true, data: data || [] };
  } catch {
    return { success: true, data: [] };
  }
}

export async function createBroadcastLog(
  log: EmailBroadcastLogInsert,
): Promise<ApiResult<EmailBroadcastLogRow | null>> {
  if (!isSupabaseConfigured) {
    return { success: true, data: null };
  }

  try {
    const { data, error } = await supabase
      .from("email_broadcast_logs")
      .insert(log)
      .select()
      .single();

    if (error) {
      console.warn("Could not insert email_broadcast_logs:", error.message);
      return { success: false, error: error.message };
    }

    return { success: true, data };
  } catch (err: unknown) {
    return { success: false, error: (err as Error)?.message || "Failed to save broadcast log." };
  }
}

// ── isDemoMode export (used by submit.tsx banner) ─────────────────────────────

export const isDemoMode = !isSupabaseConfigured;
