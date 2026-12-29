/**
 * TypeScript types derived from the Supabase database schema.
 *
 * These are hand-maintained to match supabase/migrations/001_init.sql.
 * For production, you can also generate these automatically with:
 *   npx supabase gen types typescript --project-id your-project-id > src/lib/supabase.types.ts
 */

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type TableRelationship = {
  foreignKeyName: string;
  columns: string[];
  isOneToOne?: boolean;
  referencedRelation: string;
  referencedColumns: string[];
};

export interface Database {
  public: {
    Tables: {
      writers: {
        Row: {
          id: string;
          full_name: string;
          pen_name: string | null;
          email: string;
          whatsapp: string | null;
          bio: string | null;
          social_media_link: string | null;
          location: string | null;
          registration_date: string;
          status: string;
          is_public: boolean;
          // ── Featured Writer (migration 021) ──────────────────────────
          is_featured: boolean;
          featured_bio: string | null;
          featured_slug: string | null;
          looker_studio_embed_url: string | null;
          dashboard_token: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["writers"]["Row"], "id" | "registration_date"> & {
          id?: string;
          registration_date?: string;
        };
        Update: Partial<Database["public"]["Tables"]["writers"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      submissions: {
        Row: {
          id: string;
          submission_code: string;
          writer_id: string;
          novel_title: string;
          genre: string | null;
          novel_status: string | null;
          description: string | null;
          manuscript_drive_url: string | null;
          manuscript_drive_file_id: string | null;
          cover_drive_url: string | null;
          cover_drive_file_id: string | null;
          manuscript_upload_failed: boolean;
          cover_upload_failed: boolean;
          submission_date: string;
          current_status: string;
          current_stage: string | null;
          last_updated: string;
          admin_notes: string | null;
          /** Admin-written note visible to writer on the tracking page */
          status_note: string | null;
          published_url: string | null;
          public_cover_image_url: string | null;
          episode_count: number | null;
          estimated_publish_at: string | null;
          language: string | null;
          is_completed: boolean;
        };
        Insert: Omit<
          Database["public"]["Tables"]["submissions"]["Row"],
          "id" | "submission_date" | "last_updated" | "is_completed"
        > & {
          id?: string;
          submission_date?: string;
          last_updated?: string;
          is_completed?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["submissions"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      status_history: {
        Row: {
          id: string;
          submission_id: string;
          old_status: string | null;
          new_status: string | null;
          changed_by: string;
          changed_at: string;
          comment: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["status_history"]["Row"], "id" | "changed_at"> & {
          id?: string;
          changed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["status_history"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      submission_responses: {
        Row: {
          id: string;
          submission_id: string;
          response_text: string;
          submitted_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["submission_responses"]["Row"],
          "id" | "submitted_at"
        > & {
          id?: string;
          submitted_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["submission_responses"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      episodes: {
        Row: {
          id: string;
          submission_id: string;
          episode_number: number;
          drive_url: string | null;
          drive_file_id: string | null;
          original_filename: string | null;
          upload_failed: boolean;
          published: boolean;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["episodes"]["Row"], "id" | "created_at"> & {
          id?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["episodes"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      posts: {
        Row: {
          id: string;
          title: string;
          content: string;
          slug: string;
          published: boolean;
          meta_title: string | null;
          meta_description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["posts"]["Row"],
          "id" | "created_at" | "updated_at"
        > & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["posts"]["Insert"]>;
        Relationships: [];
      };
      policies: {
        Row: {
          id: string;
          title: string | null;
          content: string | null;
          version: string | null;
          last_updated: string;
          status: string;
        };
        Insert: Omit<Database["public"]["Tables"]["policies"]["Row"], "id" | "last_updated"> & {
          id?: string;
          last_updated?: string;
        };
        Update: Partial<Database["public"]["Tables"]["policies"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      timelines: {
        Row: {
          id: string;
          stage: string | null;
          expected_duration: string | null;
          description: string | null;
          active: boolean;
          sort_order: number;
        };
        Insert: Omit<Database["public"]["Tables"]["timelines"]["Row"], "id"> & { id?: string };
        Update: Partial<Database["public"]["Tables"]["timelines"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      faqs: {
        Row: {
          id: string;
          question: string | null;
          answer: string | null;
          category: string | null;
          sort_order: number;
          published: boolean;
        };
        Insert: Omit<Database["public"]["Tables"]["faqs"]["Row"], "id"> & { id?: string };
        Update: Partial<Database["public"]["Tables"]["faqs"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      site_settings: {
        Row: {
          id: number;
          submissions_paused: boolean;
          pause_message: string | null;
          notification_enabled: boolean;
          notification_message: string | null;
          notification_link_url: string | null;
          notification_link_text: string | null;
          notification_version: number;
          custom_head_code: string | null;
          preferred_publish_site: "unb" | "ufb";
          support_email: string;
          main_website_url: string;
          instagram_handle: string;
          instagram_url: string;
          show_floating_widget: boolean;
          trustpilot_url: string;
          show_trustpilot: boolean;
        };
        Insert: Omit<Database["public"]["Tables"]["site_settings"]["Row"], "id"> & { id?: number };
        Update: Partial<Database["public"]["Tables"]["site_settings"]["Insert"]>;
        Relationships: TableRelationship[];
      };
      writer_spotlights: {
        Row: {
          id: string;
          writer_id: string;
          spotlight_content: string | null;
          spotlight_label: string | null;
          slug: string;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["writer_spotlights"]["Row"],
          "id" | "created_at" | "updated_at"
        > & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["writer_spotlights"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "writer_spotlights_writer_id_fkey";
            columns: ["writer_id"];
            isOneToOne: false;
            referencedRelation: "writers";
            referencedColumns: ["id"];
          },
        ];
      };
      email_broadcast_logs: {
        Row: {
          id: string;
          created_at: string;
          subject: string;
          heading_en: string | null;
          heading_ur: string | null;
          body_en: string | null;
          body_ur: string | null;
          audience_filter: string;
          total_targeted: number;
          sent_count: number;
          failed_count: number;
          remaining_quota: number | null;
        };
        Insert: {
          id?: string;
          created_at?: string;
          subject: string;
          heading_en?: string | null;
          heading_ur?: string | null;
          body_en?: string | null;
          body_ur?: string | null;
          audience_filter: string;
          total_targeted?: number;
          sent_count?: number;
          failed_count?: number;
          remaining_quota?: number | null;
        };
        Update: {
          id?: string;
          created_at?: string;
          subject?: string;
          heading_en?: string | null;
          heading_ur?: string | null;
          body_en?: string | null;
          body_ur?: string | null;
          audience_filter?: string;
          total_targeted?: number;
          sent_count?: number;
          failed_count?: number;
          remaining_quota?: number | null;
        };
        Relationships: [];
      };
      seasonal_greetings: {
        Row: {
          id: string;
          campaign_key: string;
          name: string;
          is_active: boolean;
          theme_id: "new_year_gold" | "festive_emerald" | "literary_parchment";
          animation_style: "confetti" | "sparkles" | "none";
          eyebrow: string;
          title: string;
          message: string;
          signature: string;
          cta_label: string;
          starts_at: string | null;
          ends_at: string | null;
          display_version: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          campaign_key: string;
          name: string;
          is_active?: boolean;
          theme_id?: "new_year_gold" | "festive_emerald" | "literary_parchment";
          animation_style?: "confetti" | "sparkles" | "none";
          eyebrow?: string;
          title: string;
          message: string;
          signature?: string;
          cta_label?: string;
          starts_at?: string | null;
          ends_at?: string | null;
          display_version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          campaign_key?: string;
          name?: string;
          is_active?: boolean;
          theme_id?: "new_year_gold" | "festive_emerald" | "literary_parchment";
          animation_style?: "confetti" | "sparkles" | "none";
          eyebrow?: string;
          title?: string;
          message?: string;
          signature?: string;
          cta_label?: string;
          starts_at?: string | null;
          ends_at?: string | null;
          display_version?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_writers_view: {
        Row: {
          id: string;
          full_name: string;
          pen_name: string | null;
          bio: string | null;
          social_media_link: string | null;
          published_novels: Array<{
            id: string;
            novel_title: string;
            genre: string | null;
            published_url: string | null;
            novel_status: string | null;
            is_completed?: boolean;
            published_episode_count: number;
            novel_published_at: string | null;
          }>;
          /** Added by migration 022. dashboard_token and looker_studio_embed_url
           *  are intentionally NOT present here. */
          is_featured: boolean;
          featured_slug: string | null;
          has_spotlight: boolean | null;
          latest_spotlight_slug: string | null;
        };
      };
    };
    Functions: {
      get_writer_info_by_email: {
        Args: { p_email: string };
        Returns: Array<{
          full_name: string;
          pen_name: string | null;
          bio: string | null;
          social_media_link: string | null;
          location: string | null;
          has_whatsapp: boolean;
          whatsapp_masked: string | null;
        }>;
      };
      submit_novel: {
        Args: {
          p_full_name: string;
          p_pen_name: string;
          p_email: string;
          p_whatsapp: string | null;
          p_bio?: string | null;
          p_social_media_link?: string | null;
          p_location?: string | null;
          p_novel_title?: string;
          p_genre?: string | null;
          p_novel_status?: string | null;
          p_language?: string;
          p_description?: string | null;
          p_manuscript_drive_url?: string | null;
          p_manuscript_drive_file_id?: string | null;
          p_cover_drive_url?: string | null;
          p_cover_drive_file_id?: string | null;
          p_episode_count?: number | null;
          p_update_writer?: boolean;
        };
        Returns: {
          submission_code: string;
          submission_date: string;
          current_status: string;
          current_stage: string;
        };
      };
      get_writer_dashboard_by_token: {
        Args: { p_token: string };
        Returns: Array<{
          full_name: string;
          pen_name: string | null;
          looker_studio_embed_url: string | null;
          featured_slug: string | null;
          // NOTE: dashboard_token is NOT in this return type.
          // The DB function never surfaces it back to the caller.
        }>;
      };
      get_featured_writer_public: {
        Args: { p_slug: string };
        Returns: Array<{
          full_name: string;
          pen_name: string | null;
          featured_bio: string | null;
          featured_slug: string | null;
          social_media_link: string | null;
          published_novels: Array<{
            novel_title: string;
            genre: string | null;
            published_url: string | null;
            resolved_published_url: string | null;
            public_cover_image_url: string | null;
            novel_status: string | null;
            is_completed?: boolean;
            published_episode_count: number;
            novel_published_at: string | null;
          }>;
          // NOTE: dashboard_token and looker_studio_embed_url are
          // deliberately NOT in this return type — they are excluded
          // at the database level in 021_featured_writer_system.sql.
        }>;
      };
      get_spotlights_list: {
        Args: Record<PropertyKey, never>;
        Returns: Array<{
          id: string;
          slug: string;
          spotlight_label: string | null;
          created_at: string;
          display_name: string;
        }>;
      };
      get_spotlight_by_slug: {
        Args: { p_slug: string };
        Returns: Array<{
          spotlight_content: string | null;
          spotlight_label: string | null;
          created_at: string;
          display_name: string;
          social_media_link: string | null;
          published_novels: Json;
        }>;
      };
    };
    Enums: Record<string, never>;
  };
}

export type WriterRow = Database["public"]["Tables"]["writers"]["Row"];
export type SubmissionRow = Database["public"]["Tables"]["submissions"]["Row"];
export type StatusHistoryRow = Database["public"]["Tables"]["status_history"]["Row"];
export type SubmissionResponseRow = Database["public"]["Tables"]["submission_responses"]["Row"];
export type EpisodeRow = Database["public"]["Tables"]["episodes"]["Row"];
export type PostRow = Database["public"]["Tables"]["posts"]["Row"];
export type PublicWriterRow = Database["public"]["Views"]["public_writers_view"]["Row"];
export type SiteSettingsRow = Database["public"]["Tables"]["site_settings"]["Row"];
export type WriterSpotlightRow = Database["public"]["Tables"]["writer_spotlights"]["Row"];
export type EmailBroadcastLogRow = Database["public"]["Tables"]["email_broadcast_logs"]["Row"];
export type EmailBroadcastLogInsert =
  Database["public"]["Tables"]["email_broadcast_logs"]["Insert"];
export type SeasonalGreetingRow = Database["public"]["Tables"]["seasonal_greetings"]["Row"];

/** Shape returned by get_writer_dashboard_by_token() RPC.
 *  Only returned when token matches an is_featured=true writer.
 *  The dashboard_token itself is never echoed back. */
export type WriterDashboardData = {
  full_name: string;
  pen_name: string | null;
  looker_studio_embed_url: string | null;
  featured_slug: string | null;
};

/** Shape returned by get_featured_writer_public() RPC.
 *  dashboard_token and looker_studio_embed_url are NOT present — excluded at DB level. */
export type FeaturedWriterPublic = {
  full_name: string;
  pen_name: string | null;
  featured_bio: string | null;
  featured_slug: string | null;
  social_media_link: string | null;
  published_novels: Array<{
    novel_title: string;
    genre: string | null;
    published_url: string | null;
    resolved_published_url: string | null;
    public_cover_image_url: string | null;
    novel_status: string | null;
    is_completed?: boolean;
    published_episode_count: number;
    novel_published_at: string | null;
  }>;
};
