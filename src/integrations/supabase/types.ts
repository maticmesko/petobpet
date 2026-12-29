export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      admin_devices: {
        Row: {
          device_hash: string
          first_seen_at: string
          id: string
          label: string | null
          last_seen_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          device_hash: string
          first_seen_at?: string
          id?: string
          label?: string | null
          last_seen_at?: string
          user_agent?: string | null
        }
        Update: {
          device_hash?: string
          first_seen_at?: string
          id?: string
          label?: string | null
          last_seen_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      admin_login_attempts: {
        Row: {
          attempted_at: string
          id: string
          ip_hash: string
          stage: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          id?: string
          ip_hash: string
          stage?: string
          success?: boolean
        }
        Update: {
          attempted_at?: string
          id?: string
          ip_hash?: string
          stage?: string
          success?: boolean
        }
        Relationships: []
      }
      admin_security: {
        Row: {
          created_at: string
          id: boolean
          last_totp_step: number | null
          totp_enrolled_at: string | null
          totp_secret: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: boolean
          last_totp_step?: number | null
          totp_enrolled_at?: string | null
          totp_secret?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: boolean
          last_totp_step?: number | null
          totp_enrolled_at?: string | null
          totp_secret?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      analytics_alerts: {
        Row: {
          admin_note: string | null
          alert_type: string
          analytics_day: string | null
          baseline_28d: number | null
          baseline_7d: number | null
          created_at: string
          game_key: string | null
          id: string
          metric_name: string | null
          observed_value: number | null
          puzzle_id: string | null
          sample_size: number | null
          severity: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          alert_type: string
          analytics_day?: string | null
          baseline_28d?: number | null
          baseline_7d?: number | null
          created_at?: string
          game_key?: string | null
          id?: string
          metric_name?: string | null
          observed_value?: number | null
          puzzle_id?: string | null
          sample_size?: number | null
          severity?: string
          status?: string
          updated_at?: string
        }
        Update: {
          admin_note?: string | null
          alert_type?: string
          analytics_day?: string | null
          baseline_28d?: number | null
          baseline_7d?: number | null
          created_at?: string
          game_key?: string | null
          id?: string
          metric_name?: string | null
          observed_value?: number | null
          puzzle_id?: string | null
          sample_size?: number | null
          severity?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      analytics_events: {
        Row: {
          analytics_day: string
          anonymous_id: string | null
          app_version: string | null
          attempt_id: string | null
          browser_family: string | null
          consent_mode: string | null
          device_category: string | null
          edition_date: string | null
          environment: string
          event_id: string
          event_name: string
          event_schema_version: number
          game_key: string | null
          identity_key: string
          is_daily: boolean | null
          is_internal: boolean
          landing_page: string | null
          occurred_at_client: string | null
          operating_system: string | null
          page_path: string | null
          page_title: string | null
          properties: NonNullable<Json>
          puzzle_id: string | null
          puzzle_number: number | null
          received_at_server: string
          referrer_domain: string | null
          session_id: string | null
          site_host: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          analytics_day: string
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string
          event_id: string
          event_name: string
          event_schema_version?: number
          game_key?: string | null
          identity_key: string
          is_daily?: boolean | null
          is_internal?: boolean
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: NonNullable<Json>
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string
          referrer_domain?: string | null
          session_id?: string | null
          site_host?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          analytics_day?: string
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string
          event_id?: string
          event_name?: string
          event_schema_version?: number
          game_key?: string | null
          identity_key?: string
          is_daily?: boolean | null
          is_internal?: boolean
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: NonNullable<Json>
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string
          referrer_domain?: string | null
          session_id?: string | null
          site_host?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
      analytics_sessions: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string
          anonymous_id: string | null
          browser_family: string | null
          created_at: string
          device_category: string | null
          ended_at: string | null
          environment: string
          exit_page: string | null
          game_completion_count: number
          game_start_count: number
          identity_key: string
          is_engaged: boolean | null
          is_internal: boolean
          is_new_visitor: boolean | null
          landing_page: string | null
          last_activity_at: string
          max_scroll_depth: number | null
          meaningful_interaction_count: number
          measurement_quality: string
          operating_system: string | null
          pageview_count: number
          produced_5of5: boolean
          referrer_domain: string | null
          session_id: string
          site_host: string | null
          source: string
          started_at: string
          updated_at: string
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day: string
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string
          device_category?: string | null
          ended_at?: string | null
          environment?: string
          exit_page?: string | null
          game_completion_count?: number
          game_start_count?: number
          identity_key: string
          is_engaged?: boolean | null
          is_internal?: boolean
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number
          measurement_quality?: string
          operating_system?: string | null
          pageview_count?: number
          produced_5of5?: boolean
          referrer_domain?: string | null
          session_id: string
          site_host?: string | null
          source?: string
          started_at?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string
          device_category?: string | null
          ended_at?: string | null
          environment?: string
          exit_page?: string | null
          game_completion_count?: number
          game_start_count?: number
          identity_key?: string
          is_engaged?: boolean | null
          is_internal?: boolean
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number
          measurement_quality?: string
          operating_system?: string | null
          pageview_count?: number
          produced_5of5?: boolean
          referrer_domain?: string | null
          session_id?: string
          site_host?: string | null
          source?: string
          started_at?: string
          updated_at?: string
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
      auth_known_devices: {
        Row: {
          device_hash: string
          first_seen_at: string
          id: string
          last_seen_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          device_hash: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          device_hash?: string
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      casovnica_events: {
        Row: {
          created_at: string
          icon: string
          id: string
          items: NonNullable<Json>
          theme: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          items: NonNullable<Json>
          theme: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          items?: NonNullable<Json>
          theme?: string
          updated_at?: string
        }
        Relationships: []
      }
      connection_groups: {
        Row: {
          color: string
          created_at: string
          difficulty: number | null
          id: string
          theme: string
          words: string[]
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          difficulty?: number | null
          id?: string
          theme: string
          words: string[]
        }
        Update: {
          color?: string
          created_at?: string
          difficulty?: number | null
          id?: string
          theme?: string
          words?: string[]
        }
        Relationships: []
      }
      crossword_puzzles: {
        Row: {
          cols: number
          created_at: string
          entries: NonNullable<Json>
          id: string
          pattern: NonNullable<Json>
          publication_date: string | null
          rows: number
          slug: string | null
          solution: NonNullable<Json>
          title: string
          updated_at: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          cols: number
          created_at?: string
          entries: NonNullable<Json>
          id?: string
          pattern: NonNullable<Json>
          publication_date?: string | null
          rows: number
          slug?: string | null
          solution: NonNullable<Json>
          title?: string
          updated_at?: string
          variant: string
        }
        Update: {
          cols?: number
          created_at?: string
          entries?: NonNullable<Json>
          id?: string
          pattern?: NonNullable<Json>
          publication_date?: string | null
          rows?: number
          slug?: string | null
          solution?: NonNullable<Json>
          title?: string
          updated_at?: string
          variant?: string
        }
        Relationships: []
      }
      crossword_schedule: {
        Row: {
          created_at: string
          crossword_id: string
          puzzle_date: string
          updated_at: string
          variant: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          crossword_id: string
          puzzle_date: string
          updated_at?: string
          variant: string
        }
        Update: {
          created_at?: string
          crossword_id?: string
          puzzle_date?: string
          updated_at?: string
          variant?: string
        }
        Relationships: [
          {
            foreignKeyName: "crossword_schedule_crossword_id_fkey"
            columns: ["crossword_id"]
            isOneToOne: false
            referencedRelation: "crossword_puzzles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_puzzles: {
        Row: {
          casovnica_event_id: string | null
          created_at: string
          editor_name: string | null
          flux_board_id: string | null
          planinka_event_id: string | null
          povezave_event_id: string | null
          povezave_group_ids: string[] | null
          puzzle_date: string
          quote_id: string | null
          timeline_item_ids: string[] | null
          vijuga_event_id: string | null
          wend_puzzle_id: string | null
          zip_puzzle_id: string | null
        }
        ComputedFields: never
        Insert: {
          casovnica_event_id?: string | null
          created_at?: string
          editor_name?: string | null
          flux_board_id?: string | null
          planinka_event_id?: string | null
          povezave_event_id?: string | null
          povezave_group_ids?: string[] | null
          puzzle_date: string
          quote_id?: string | null
          timeline_item_ids?: string[] | null
          vijuga_event_id?: string | null
          wend_puzzle_id?: string | null
          zip_puzzle_id?: string | null
        }
        Update: {
          casovnica_event_id?: string | null
          created_at?: string
          editor_name?: string | null
          flux_board_id?: string | null
          planinka_event_id?: string | null
          povezave_event_id?: string | null
          povezave_group_ids?: string[] | null
          puzzle_date?: string
          quote_id?: string | null
          timeline_item_ids?: string[] | null
          vijuga_event_id?: string | null
          wend_puzzle_id?: string | null
          zip_puzzle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "daily_puzzles_casovnica_event_id_fkey"
            columns: ["casovnica_event_id"]
            isOneToOne: false
            referencedRelation: "casovnica_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_flux_board_id_fkey"
            columns: ["flux_board_id"]
            isOneToOne: false
            referencedRelation: "flux_boards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_planinka_event_id_fkey"
            columns: ["planinka_event_id"]
            isOneToOne: false
            referencedRelation: "planinka_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_povezave_event_id_fkey"
            columns: ["povezave_event_id"]
            isOneToOne: false
            referencedRelation: "povezave_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_quote_id_fkey"
            columns: ["quote_id"]
            isOneToOne: false
            referencedRelation: "praise_lines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_vijuga_event_id_fkey"
            columns: ["vijuga_event_id"]
            isOneToOne: false
            referencedRelation: "vijuga_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_wend_puzzle_id_fkey"
            columns: ["wend_puzzle_id"]
            isOneToOne: false
            referencedRelation: "wend_puzzles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_puzzles_zip_puzzle_id_fkey"
            columns: ["zip_puzzle_id"]
            isOneToOne: false
            referencedRelation: "zip_puzzles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_song: {
        Row: {
          artist: string
          artwork_url: string | null
          category: string
          clip_start_ms: number
          created_at: string
          itunes_track_id: number | null
          preview_url: string
          puzzle_date: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artist: string
          artwork_url?: string | null
          category: string
          clip_start_ms?: number
          created_at?: string
          itunes_track_id?: number | null
          preview_url: string
          puzzle_date: string
          title: string
          updated_at?: string
        }
        Update: {
          artist?: string
          artwork_url?: string | null
          category?: string
          clip_start_ms?: number
          created_at?: string
          itunes_track_id?: number | null
          preview_url?: string
          puzzle_date?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      daily_visuals: {
        Row: {
          alt: string | null
          caption: string | null
          created_at: string
          image_url: string
          occasion: string | null
          puzzle_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alt?: string | null
          caption?: string | null
          created_at?: string
          image_url: string
          occasion?: string | null
          puzzle_date: string
          updated_at?: string
        }
        Update: {
          alt?: string | null
          caption?: string | null
          created_at?: string
          image_url?: string
          occasion?: string | null
          puzzle_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      editorial_notes: {
        Row: {
          md: string
          note: string
          occasion: string | null
          tag: string | null
          theme: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          md: string
          note: string
          occasion?: string | null
          tag?: string | null
          theme?: string | null
          updated_at?: string
        }
        Update: {
          md?: string
          note?: string
          occasion?: string | null
          tag?: string | null
          theme?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      email_campaigns: {
        Row: {
          audience: string
          body: string
          created_at: string
          error: string | null
          failed_count: number
          id: string
          recipients_count: number
          scheduled_at: string | null
          sent_at: string | null
          status: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body: string
          created_at?: string
          error?: string | null
          failed_count?: number
          id?: string
          recipients_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          subject: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          error?: string | null
          failed_count?: number
          id?: string
          recipients_count?: number
          scheduled_at?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
        }
        Relationships: []
      }
      email_contacts: {
        Row: {
          created_at: string
          email: string
          last_reminder_sent_on: string | null
          marketing_opt_in: boolean
          reminders_opt_in: boolean
          unsubscribe_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          last_reminder_sent_on?: string | null
          marketing_opt_in?: boolean
          reminders_opt_in?: boolean
          unsubscribe_token?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string
          last_reminder_sent_on?: string | null
          marketing_opt_in?: boolean
          reminders_opt_in?: boolean
          unsubscribe_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          kind: string
          provider_id: string | null
          status: string
          subject: string | null
          to_email: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          kind: string
          provider_id?: string | null
          status: string
          subject?: string | null
          to_email: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          kind?: string
          provider_id?: string | null
          status?: string
          subject?: string | null
          to_email?: string
          user_id?: string | null
        }
        Relationships: []
      }
      extra_puzzles: {
        Row: {
          content: NonNullable<Json>
          created_at: string
          game: string
          id: string
          note: string | null
          publication_date: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          created_at?: string
          game: string
          id?: string
          note?: string | null
          publication_date?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          content?: NonNullable<Json>
          created_at?: string
          game?: string
          id?: string
          note?: string | null
          publication_date?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      extra_results: {
        Row: {
          completed_at: string
          detail: NonNullable<Json>
          duration_ms: number
          game: string
          hints_used: number
          mistakes: number
          player_id: string
          puzzle_date: string
          score: number
          solved: boolean
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number
          game: string
          hints_used?: number
          mistakes?: number
          player_id: string
          puzzle_date: string
          score?: number
          solved?: boolean
        }
        Update: {
          completed_at?: string
          detail?: NonNullable<Json>
          duration_ms?: number
          game?: string
          hints_used?: number
          mistakes?: number
          player_id?: string
          puzzle_date?: string
          score?: number
          solved?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "extra_results_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      flux_boards: {
        Row: {
          created_at: string
          difficulty: number
          id: string
          initial: boolean[]
          size: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          difficulty?: number
          id?: string
          initial: boolean[]
          size?: number
        }
        Update: {
          created_at?: string
          difficulty?: number
          id?: string
          initial?: boolean[]
          size?: number
        }
        Relationships: []
      }
      game_catalog: {
        Row: {
          brand_color: string | null
          counts_toward_daily_goal: boolean
          created_at: string
          daily_order: number | null
          display_name: string
          game_key: string
          is_active: boolean
          is_daily: boolean
          legacy_aliases: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_color?: string | null
          counts_toward_daily_goal?: boolean
          created_at?: string
          daily_order?: number | null
          display_name: string
          game_key: string
          is_active?: boolean
          is_daily?: boolean
          legacy_aliases?: string[]
          updated_at?: string
        }
        Update: {
          brand_color?: string | null
          counts_toward_daily_goal?: boolean
          created_at?: string
          daily_order?: number | null
          display_name?: string
          game_key?: string
          is_active?: boolean
          is_daily?: boolean
          legacy_aliases?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      group_game_results: {
        Row: {
          completed_at: string
          duration_ms: number
          game_key: string
          gave_up: boolean
          hints_used: number
          id: string
          mistakes: number
          penalty_ms: number
          puzzle_date: string
          score: number
          solved: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string
          duration_ms?: number
          game_key: string
          gave_up?: boolean
          hints_used?: number
          id?: string
          mistakes?: number
          penalty_ms?: number
          puzzle_date: string
          score?: number
          solved?: boolean
          user_id: string
        }
        Update: {
          completed_at?: string
          duration_ms?: number
          game_key?: string
          gave_up?: boolean
          hints_used?: number
          id?: string
          mistakes?: number
          penalty_ms?: number
          puzzle_date?: string
          score?: number
          solved?: boolean
          user_id?: string
        }
        Relationships: []
      }
      group_members: {
        Row: {
          group_id: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          joined_at?: string
          role: string
          user_id: string
        }
        Update: {
          group_id?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          emoji: string | null
          id: string
          invite_code: string
          name: string
          owner_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          emoji?: string | null
          id?: string
          invite_code: string
          name: string
          owner_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          emoji?: string | null
          id?: string
          invite_code?: string
          name?: string
          owner_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      metric_definitions: {
        Row: {
          created_at: string
          definition_sl: string
          denominator_sl: string | null
          exclusions_sl: string | null
          label_sl: string
          metric_key: string
          min_sample: number
          numerator_sl: string | null
          timezone: string
          update_frequency_sl: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          definition_sl: string
          denominator_sl?: string | null
          exclusions_sl?: string | null
          label_sl: string
          metric_key: string
          min_sample?: number
          numerator_sl?: string | null
          timezone?: string
          update_frequency_sl?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          definition_sl?: string
          denominator_sl?: string | null
          exclusions_sl?: string | null
          label_sl?: string
          metric_key?: string
          min_sample?: number
          numerator_sl?: string | null
          timezone?: string
          update_frequency_sl?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          channel: string
          clicked_at: string | null
          copy_key: string | null
          created_at: string
          error: string | null
          game_day: string
          id: string
          kind: string
          player_id: string | null
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel: string
          clicked_at?: string | null
          copy_key?: string | null
          created_at?: string
          error?: string | null
          game_day: string
          id?: string
          kind: string
          player_id?: string | null
          status?: string
          user_id?: string | null
        }
        Update: {
          channel?: string
          clicked_at?: string | null
          copy_key?: string | null
          created_at?: string
          error?: string | null
          game_day?: string
          id?: string
          kind?: string
          player_id?: string | null
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      optional_game_settings: {
        Row: {
          created_at: string
          dates: string[]
          game_key: string
          is_visible: boolean
          updated_at: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dates?: string[]
          game_key: string
          is_visible?: boolean
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          created_at?: string
          dates?: string[]
          game_key?: string
          is_visible?: boolean
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: []
      }
      planinka_events: {
        Row: {
          blocked: NonNullable<Json>
          checkpoints: NonNullable<Json>
          created_at: string
          difficulty: number
          id: string
          name: string | null
          peak: string
          size: number
          solution: NonNullable<Json>
          updated_at: string
          walls: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          blocked?: NonNullable<Json>
          checkpoints: NonNullable<Json>
          created_at?: string
          difficulty?: number
          id?: string
          name?: string | null
          peak: string
          size: number
          solution: NonNullable<Json>
          updated_at?: string
          walls?: NonNullable<Json>
        }
        Update: {
          blocked?: NonNullable<Json>
          checkpoints?: NonNullable<Json>
          created_at?: string
          difficulty?: number
          id?: string
          name?: string | null
          peak?: string
          size?: number
          solution?: NonNullable<Json>
          updated_at?: string
          walls?: NonNullable<Json>
        }
        Relationships: []
      }
      player_streaks: {
        Row: {
          active_days_since_pause_award: number
          created_at: string
          current_streak: number
          last_accounted_edition_id: string | null
          last_qualified_edition_id: string | null
          last_repair_used_edition_id: string | null
          longest_streak: number
          pauses_awarded_total: number
          player_id: string
          streak_pauses_available: number
          streak_state: string
          total_active_days: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          active_days_since_pause_award?: number
          created_at?: string
          current_streak?: number
          last_accounted_edition_id?: string | null
          last_qualified_edition_id?: string | null
          last_repair_used_edition_id?: string | null
          longest_streak?: number
          pauses_awarded_total?: number
          player_id: string
          streak_pauses_available?: number
          streak_state?: string
          total_active_days?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          active_days_since_pause_award?: number
          created_at?: string
          current_streak?: number
          last_accounted_edition_id?: string | null
          last_qualified_edition_id?: string | null
          last_repair_used_edition_id?: string | null
          longest_streak?: number
          pauses_awarded_total?: number
          player_id?: string
          streak_pauses_available?: number
          streak_state?: string
          total_active_days?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      players: {
        Row: {
          created_at: string
          id: string
          nickname: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nickname?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          nickname?: string | null
        }
        Relationships: []
      }
      plays: {
        Row: {
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          game: Database["public"]["Enums"]["game_type"]
          gave_up: boolean
          hints_used: number
          id: string
          mistakes: number
          penalty_ms: number
          player_id: string
          puzzle_date: string
          raw: Json | null
          solved: boolean
          started_at: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          game: Database["public"]["Enums"]["game_type"]
          gave_up?: boolean
          hints_used?: number
          id?: string
          mistakes?: number
          penalty_ms?: number
          player_id: string
          puzzle_date: string
          raw?: Json | null
          solved?: boolean
          started_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          game?: Database["public"]["Enums"]["game_type"]
          gave_up?: boolean
          hints_used?: number
          id?: string
          mistakes?: number
          penalty_ms?: number
          player_id?: string
          puzzle_date?: string
          raw?: Json | null
          solved?: boolean
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "plays_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      povezave_events: {
        Row: {
          created_at: string
          groups: NonNullable<Json>
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          groups: NonNullable<Json>
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          groups?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      praise_lines: {
        Row: {
          created_at: string
          day_of_year: number | null
          id: string
          kind: string
          text: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_of_year?: number | null
          id?: string
          kind?: string
          text: string
        }
        Update: {
          created_at?: string
          day_of_year?: number | null
          id?: string
          kind?: string
          text?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          enabled: boolean
          endpoint: string
          failures: number
          id: string
          last_sent_at: string | null
          p256dh: string
          player_id: string
          prefs: NonNullable<Json>
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          enabled?: boolean
          endpoint: string
          failures?: number
          id?: string
          last_sent_at?: string | null
          p256dh: string
          player_id: string
          prefs?: NonNullable<Json>
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          created_at?: string
          enabled?: boolean
          endpoint?: string
          failures?: number
          id?: string
          last_sent_at?: string | null
          p256dh?: string
          player_id?: string
          prefs?: NonNullable<Json>
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      puzzle_archive_entries: {
        Row: {
          created_at: string
          deleted_at: string | null
          editorial_difficulty_label: string | null
          editorial_difficulty_score: number | null
          editorial_note: string | null
          expected_completion_rate_max: number | null
          expected_completion_rate_min: number | null
          expected_hint_rate_max: number | null
          expected_hint_rate_min: number | null
          expected_no_hint_rate_max: number | null
          expected_no_hint_rate_min: number | null
          first_published_at: string | null
          game_type: string
          id: string
          publication_date: string | null
          puzzle_id: string
          puzzle_number: number
          status: string
          target_solve_seconds: number | null
          theme: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          editorial_difficulty_label?: string | null
          editorial_difficulty_score?: number | null
          editorial_note?: string | null
          expected_completion_rate_max?: number | null
          expected_completion_rate_min?: number | null
          expected_hint_rate_max?: number | null
          expected_hint_rate_min?: number | null
          expected_no_hint_rate_max?: number | null
          expected_no_hint_rate_min?: number | null
          first_published_at?: string | null
          game_type: string
          id?: string
          publication_date?: string | null
          puzzle_id: string
          puzzle_number: number
          status?: string
          target_solve_seconds?: number | null
          theme?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          editorial_difficulty_label?: string | null
          editorial_difficulty_score?: number | null
          editorial_note?: string | null
          expected_completion_rate_max?: number | null
          expected_completion_rate_min?: number | null
          expected_hint_rate_max?: number | null
          expected_hint_rate_min?: number | null
          expected_no_hint_rate_max?: number | null
          expected_no_hint_rate_min?: number | null
          first_published_at?: string | null
          game_type?: string
          id?: string
          publication_date?: string | null
          puzzle_id?: string
          puzzle_number?: number
          status?: string
          target_solve_seconds?: number | null
          theme?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      puzzle_attempts: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string
          anonymous_id: string | null
          attempt_id: string
          attempt_mode: string
          completed_at: string | null
          completion_position_in_daily_sequence: number | null
          created_at: string
          early_exit: boolean | null
          edition_date: string
          environment: string
          exit_stage: string | null
          game_key: string
          hint_count: number | null
          identity_key: string
          is_daily: boolean
          is_internal: boolean
          last_activity_at: string
          meaningful_action_count: number | null
          measurement_quality: string
          mistake_count: number | null
          puzzle_id: string
          puzzle_number: number | null
          resumed_count: number
          solution_used: boolean | null
          source: string
          source_session_id: string | null
          started_at: string
          status: string
          updated_at: string
          used_hint: boolean | null
          user_id: string | null
          wall_duration_ms: number | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day: string
          anonymous_id?: string | null
          attempt_id?: string
          attempt_mode?: string
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string
          early_exit?: boolean | null
          edition_date: string
          environment?: string
          exit_stage?: string | null
          game_key: string
          hint_count?: number | null
          identity_key: string
          is_daily?: boolean
          is_internal?: boolean
          last_activity_at?: string
          meaningful_action_count?: number | null
          measurement_quality?: string
          mistake_count?: number | null
          puzzle_id: string
          puzzle_number?: number | null
          resumed_count?: number
          solution_used?: boolean | null
          source?: string
          source_session_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string
          anonymous_id?: string | null
          attempt_id?: string
          attempt_mode?: string
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string
          early_exit?: boolean | null
          edition_date?: string
          environment?: string
          exit_stage?: string | null
          game_key?: string
          hint_count?: number | null
          identity_key?: string
          is_daily?: boolean
          is_internal?: boolean
          last_activity_at?: string
          meaningful_action_count?: number | null
          measurement_quality?: string
          mistake_count?: number | null
          puzzle_id?: string
          puzzle_number?: number | null
          resumed_count?: number
          solution_used?: boolean | null
          source?: string
          source_session_id?: string | null
          started_at?: string
          status?: string
          updated_at?: string
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Relationships: []
      }
      puzzle_disables: {
        Row: {
          created_at: string
          game_key: string
          puzzle_date: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_key: string
          puzzle_date: string
          reason?: string | null
        }
        Update: {
          created_at?: string
          game_key?: string
          puzzle_date?: string
          reason?: string | null
        }
        Relationships: []
      }
      puzzle_feedback: {
        Row: {
          analytics_day: string | null
          attempt_id: string | null
          comment: string | null
          difficulty_rating: string | null
          edition_date: string | null
          enjoyment_rating: string | null
          environment: string
          favorite_daily_game: string | null
          game_key: string | null
          id: string
          identity_key: string
          is_internal: boolean
          issue_report_type: string | null
          puzzle_id: string | null
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          analytics_day?: string | null
          attempt_id?: string | null
          comment?: string | null
          difficulty_rating?: string | null
          edition_date?: string | null
          enjoyment_rating?: string | null
          environment?: string
          favorite_daily_game?: string | null
          game_key?: string | null
          id?: string
          identity_key: string
          is_internal?: boolean
          issue_report_type?: string | null
          puzzle_id?: string | null
          submitted_at?: string
        }
        Update: {
          analytics_day?: string | null
          attempt_id?: string | null
          comment?: string | null
          difficulty_rating?: string | null
          edition_date?: string | null
          enjoyment_rating?: string | null
          environment?: string
          favorite_daily_game?: string | null
          game_key?: string | null
          id?: string
          identity_key?: string
          is_internal?: boolean
          issue_report_type?: string | null
          puzzle_id?: string | null
          submitted_at?: string
        }
        Relationships: []
      }
      puzzle_number_counters: {
        Row: {
          game_type: string
          last_number: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          game_type: string
          last_number?: number
          updated_at?: string
        }
        Update: {
          game_type?: string
          last_number?: number
          updated_at?: string
        }
        Relationships: []
      }
      site_config: {
        Row: {
          key: string
          updated_at: string
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      social_assets: {
        Row: {
          caption_fb: string | null
          caption_ig: string | null
          created_at: string
          edition_date: string
          format: string
          game_key: string | null
          id: string
          image_path: string | null
          kind: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          caption_fb?: string | null
          caption_ig?: string | null
          created_at?: string
          edition_date: string
          format: string
          game_key?: string | null
          id?: string
          image_path?: string | null
          kind: string
          status?: string
          title: string
        }
        Update: {
          caption_fb?: string | null
          caption_ig?: string | null
          created_at?: string
          edition_date?: string
          format?: string
          game_key?: string | null
          id?: string
          image_path?: string | null
          kind?: string
          status?: string
          title?: string
        }
        Relationships: []
      }
      song_pool: {
        Row: {
          artist: string
          category: string | null
          created_at: string
          difficulty: string | null
          id: string
          played_on: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          artist: string
          category?: string | null
          created_at?: string
          difficulty?: string | null
          id?: string
          played_on?: string | null
          title: string
        }
        Update: {
          artist?: string
          category?: string | null
          created_at?: string
          difficulty?: string | null
          id?: string
          played_on?: string | null
          title?: string
        }
        Relationships: []
      }
      streak_events: {
        Row: {
          created_at: string
          current_streak: number | null
          edition_id: string
          event: string
          game: string | null
          id: string
          pauses_available: number | null
          player_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_streak?: number | null
          edition_id: string
          event: string
          game?: string | null
          id?: string
          pauses_available?: number | null
          player_id: string
        }
        Update: {
          created_at?: string
          current_streak?: number | null
          edition_id?: string
          event?: string
          game?: string | null
          id?: string
          pauses_available?: number | null
          player_id?: string
        }
        Relationships: []
      }
      streak_qualifications: {
        Row: {
          created_at: string
          edition_id: string
          game: string | null
          player_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edition_id: string
          game?: string | null
          player_id: string
        }
        Update: {
          created_at?: string
          edition_id?: string
          game?: string | null
          player_id?: string
        }
        Relationships: []
      }
      streaks: {
        Row: {
          current_streak: number
          freezes_left: number
          freezes_week: number | null
          last_perfect_date: string | null
          longest_streak: number
          player_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          current_streak?: number
          freezes_left?: number
          freezes_week?: number | null
          last_perfect_date?: string | null
          longest_streak?: number
          player_id: string
          updated_at?: string
        }
        Update: {
          current_streak?: number
          freezes_left?: number
          freezes_week?: number | null
          last_perfect_date?: string | null
          longest_streak?: number
          player_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "streaks_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          id: string
          last_event_at: string | null
          offer: string | null
          paddle_customer_id: string | null
          paddle_subscription_id: string
          plan: string
          price_id: string | null
          product_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          last_event_at?: string | null
          offer?: string | null
          paddle_customer_id?: string | null
          paddle_subscription_id: string
          plan?: string
          price_id?: string | null
          product_id?: string | null
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          id?: string
          last_event_at?: string | null
          offer?: string | null
          paddle_customer_id?: string | null
          paddle_subscription_id?: string
          plan?: string
          price_id?: string | null
          product_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      timeline_items: {
        Row: {
          category: string | null
          created_at: string
          fact: string | null
          id: string
          label: string
          year: number
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          fact?: string | null
          id?: string
          label: string
          year: number
        }
        Update: {
          category?: string | null
          created_at?: string
          fact?: string | null
          id?: string
          label?: string
          year?: number
        }
        Relationships: []
      }
      top5_editorial_queue: {
        Row: {
          created_at: string
          payload: NonNullable<Json>
          puzzle_date: string
          review_state: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          payload?: NonNullable<Json>
          puzzle_date: string
          review_state?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          payload?: NonNullable<Json>
          puzzle_date?: string
          review_state?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      user_messages: {
        Row: {
          admin_note: string | null
          created_at: string
          edition_date: string | null
          game_key: string | null
          id: string
          kind: string
          message: string
          page_path: string | null
          puzzle_number: number | null
          replied_at: string | null
          reply_body: string | null
          reply_email: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          edition_date?: string | null
          game_key?: string | null
          id?: string
          kind?: string
          message: string
          page_path?: string | null
          puzzle_number?: number | null
          replied_at?: string | null
          reply_body?: string | null
          reply_email?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          edition_date?: string | null
          game_key?: string | null
          id?: string
          kind?: string
          message?: string
          page_path?: string | null
          puzzle_number?: number | null
          replied_at?: string | null
          reply_body?: string | null
          reply_email?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      vijuga_events: {
        Row: {
          created_at: string
          grid: string[]
          icon: string
          id: string
          theme: string
          updated_at: string
          words: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grid?: string[]
          icon?: string
          id?: string
          theme: string
          updated_at?: string
          words?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          grid?: string[]
          icon?: string
          id?: string
          theme?: string
          updated_at?: string
          words?: NonNullable<Json>
        }
        Relationships: []
      }
      wend_puzzles: {
        Row: {
          created_at: string
          grid: string[]
          id: string
          theme: string
          words: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grid: string[]
          id?: string
          theme: string
          words: NonNullable<Json>
        }
        Update: {
          created_at?: string
          grid?: string[]
          id?: string
          theme?: string
          words?: NonNullable<Json>
        }
        Relationships: []
      }
      word_bank: {
        Row: {
          category: string | null
          created_at: string
          difficulty: number | null
          id: string
          word: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          difficulty?: number | null
          id?: string
          word: string
        }
        Update: {
          category?: string | null
          created_at?: string
          difficulty?: number | null
          id?: string
          word?: string
        }
        Relationships: []
      }
      zip_puzzles: {
        Row: {
          created_at: string
          id: string
          peak_name: string
          points: NonNullable<Json>
          size: number
          solution: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          peak_name: string
          points: NonNullable<Json>
          size?: number
          solution: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          peak_name?: string
          points?: NonNullable<Json>
          size?: number
          solution?: NonNullable<Json>
        }
        Relationships: []
      }
    }
    Views: {
      v_clean_attempts: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string | null
          anonymous_id: string | null
          attempt_id: string | null
          attempt_mode: string | null
          completed_at: string | null
          completion_position_in_daily_sequence: number | null
          created_at: string | null
          early_exit: boolean | null
          edition_date: string | null
          environment: string | null
          exit_stage: string | null
          game_key: string | null
          hint_count: number | null
          identity_key: string | null
          is_daily: boolean | null
          is_internal: boolean | null
          last_activity_at: string | null
          meaningful_action_count: number | null
          measurement_quality: string | null
          mistake_count: number | null
          puzzle_id: string | null
          puzzle_number: number | null
          resumed_count: number | null
          solution_used: boolean | null
          source: string | null
          source_session_id: string | null
          started_at: string | null
          status: string | null
          updated_at: string | null
          used_hint: boolean | null
          user_id: string | null
          wall_duration_ms: number | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          attempt_id?: string | null
          attempt_mode?: string | null
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string | null
          early_exit?: boolean | null
          edition_date?: string | null
          environment?: string | null
          exit_stage?: string | null
          game_key?: string | null
          hint_count?: number | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          last_activity_at?: string | null
          meaningful_action_count?: number | null
          measurement_quality?: string | null
          mistake_count?: number | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          resumed_count?: number | null
          solution_used?: boolean | null
          source?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string | null
          updated_at?: string | null
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          attempt_id?: string | null
          attempt_mode?: string | null
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string | null
          early_exit?: boolean | null
          edition_date?: string | null
          environment?: string | null
          exit_stage?: string | null
          game_key?: string | null
          hint_count?: number | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          last_activity_at?: string | null
          meaningful_action_count?: number | null
          measurement_quality?: string | null
          mistake_count?: number | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          resumed_count?: number | null
          solution_used?: boolean | null
          source?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string | null
          updated_at?: string | null
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Relationships: []
      }
      v_clean_events: {
        Row: {
          analytics_day: string | null
          anonymous_id: string | null
          app_version: string | null
          attempt_id: string | null
          browser_family: string | null
          consent_mode: string | null
          device_category: string | null
          edition_date: string | null
          environment: string | null
          event_id: string | null
          event_name: string | null
          event_schema_version: number | null
          game_key: string | null
          identity_key: string | null
          is_daily: boolean | null
          is_internal: boolean | null
          landing_page: string | null
          occurred_at_client: string | null
          operating_system: string | null
          page_path: string | null
          page_title: string | null
          properties: Json | null
          puzzle_id: string | null
          puzzle_number: number | null
          received_at_server: string | null
          referrer_domain: string | null
          session_id: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          analytics_day?: string | null
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string | null
          event_id?: string | null
          event_name?: string | null
          event_schema_version?: number | null
          game_key?: string | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: Json | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string | null
          referrer_domain?: string | null
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          analytics_day?: string | null
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string | null
          event_id?: string | null
          event_name?: string | null
          event_schema_version?: number | null
          game_key?: string | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: Json | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string | null
          referrer_domain?: string | null
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
      v_clean_sessions: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string | null
          anonymous_id: string | null
          browser_family: string | null
          created_at: string | null
          device_category: string | null
          ended_at: string | null
          environment: string | null
          exit_page: string | null
          game_completion_count: number | null
          game_start_count: number | null
          identity_key: string | null
          is_engaged: boolean | null
          is_internal: boolean | null
          is_new_visitor: boolean | null
          landing_page: string | null
          last_activity_at: string | null
          max_scroll_depth: number | null
          meaningful_interaction_count: number | null
          measurement_quality: string | null
          operating_system: string | null
          pageview_count: number | null
          produced_5of5: boolean | null
          referrer_domain: string | null
          session_id: string | null
          source: string | null
          started_at: string | null
          updated_at: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string | null
          device_category?: string | null
          ended_at?: string | null
          environment?: string | null
          exit_page?: string | null
          game_completion_count?: number | null
          game_start_count?: number | null
          identity_key?: string | null
          is_engaged?: boolean | null
          is_internal?: boolean | null
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string | null
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number | null
          measurement_quality?: string | null
          operating_system?: string | null
          pageview_count?: number | null
          produced_5of5?: boolean | null
          referrer_domain?: string | null
          session_id?: string | null
          source?: string | null
          started_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string | null
          device_category?: string | null
          ended_at?: string | null
          environment?: string | null
          exit_page?: string | null
          game_completion_count?: number | null
          game_start_count?: number | null
          identity_key?: string | null
          is_engaged?: boolean | null
          is_internal?: boolean | null
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string | null
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number | null
          measurement_quality?: string | null
          operating_system?: string | null
          pageview_count?: number | null
          produced_5of5?: boolean | null
          referrer_domain?: string | null
          session_id?: string | null
          source?: string | null
          started_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
      v_raw_attempts: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string | null
          anonymous_id: string | null
          attempt_id: string | null
          attempt_mode: string | null
          completed_at: string | null
          completion_position_in_daily_sequence: number | null
          created_at: string | null
          early_exit: boolean | null
          edition_date: string | null
          environment: string | null
          exit_stage: string | null
          game_key: string | null
          hint_count: number | null
          identity_key: string | null
          is_daily: boolean | null
          is_internal: boolean | null
          last_activity_at: string | null
          meaningful_action_count: number | null
          measurement_quality: string | null
          mistake_count: number | null
          puzzle_id: string | null
          puzzle_number: number | null
          resumed_count: number | null
          solution_used: boolean | null
          source: string | null
          source_session_id: string | null
          started_at: string | null
          status: string | null
          updated_at: string | null
          used_hint: boolean | null
          user_id: string | null
          wall_duration_ms: number | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          attempt_id?: string | null
          attempt_mode?: string | null
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string | null
          early_exit?: boolean | null
          edition_date?: string | null
          environment?: string | null
          exit_stage?: string | null
          game_key?: string | null
          hint_count?: number | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          last_activity_at?: string | null
          meaningful_action_count?: number | null
          measurement_quality?: string | null
          mistake_count?: number | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          resumed_count?: number | null
          solution_used?: boolean | null
          source?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string | null
          updated_at?: string | null
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          attempt_id?: string | null
          attempt_mode?: string | null
          completed_at?: string | null
          completion_position_in_daily_sequence?: number | null
          created_at?: string | null
          early_exit?: boolean | null
          edition_date?: string | null
          environment?: string | null
          exit_stage?: string | null
          game_key?: string | null
          hint_count?: number | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          last_activity_at?: string | null
          meaningful_action_count?: number | null
          measurement_quality?: string | null
          mistake_count?: number | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          resumed_count?: number | null
          solution_used?: boolean | null
          source?: string | null
          source_session_id?: string | null
          started_at?: string | null
          status?: string | null
          updated_at?: string | null
          used_hint?: boolean | null
          user_id?: string | null
          wall_duration_ms?: number | null
        }
        Relationships: []
      }
      v_raw_events: {
        Row: {
          analytics_day: string | null
          anonymous_id: string | null
          app_version: string | null
          attempt_id: string | null
          browser_family: string | null
          consent_mode: string | null
          device_category: string | null
          edition_date: string | null
          environment: string | null
          event_id: string | null
          event_name: string | null
          event_schema_version: number | null
          game_key: string | null
          identity_key: string | null
          is_daily: boolean | null
          is_internal: boolean | null
          landing_page: string | null
          occurred_at_client: string | null
          operating_system: string | null
          page_path: string | null
          page_title: string | null
          properties: Json | null
          puzzle_id: string | null
          puzzle_number: number | null
          received_at_server: string | null
          referrer_domain: string | null
          session_id: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          analytics_day?: string | null
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string | null
          event_id?: string | null
          event_name?: string | null
          event_schema_version?: number | null
          game_key?: string | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: Json | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string | null
          referrer_domain?: string | null
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          analytics_day?: string | null
          anonymous_id?: string | null
          app_version?: string | null
          attempt_id?: string | null
          browser_family?: string | null
          consent_mode?: string | null
          device_category?: string | null
          edition_date?: string | null
          environment?: string | null
          event_id?: string | null
          event_name?: string | null
          event_schema_version?: number | null
          game_key?: string | null
          identity_key?: string | null
          is_daily?: boolean | null
          is_internal?: boolean | null
          landing_page?: string | null
          occurred_at_client?: string | null
          operating_system?: string | null
          page_path?: string | null
          page_title?: string | null
          properties?: Json | null
          puzzle_id?: string | null
          puzzle_number?: number | null
          received_at_server?: string | null
          referrer_domain?: string | null
          session_id?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
      v_raw_sessions: {
        Row: {
          active_duration_ms: number | null
          analytics_day: string | null
          anonymous_id: string | null
          browser_family: string | null
          created_at: string | null
          device_category: string | null
          ended_at: string | null
          environment: string | null
          exit_page: string | null
          game_completion_count: number | null
          game_start_count: number | null
          identity_key: string | null
          is_engaged: boolean | null
          is_internal: boolean | null
          is_new_visitor: boolean | null
          landing_page: string | null
          last_activity_at: string | null
          max_scroll_depth: number | null
          meaningful_interaction_count: number | null
          measurement_quality: string | null
          operating_system: string | null
          pageview_count: number | null
          produced_5of5: boolean | null
          referrer_domain: string | null
          session_id: string | null
          source: string | null
          started_at: string | null
          updated_at: string | null
          user_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          viewport_group: string | null
        }
        ComputedFields: never
        Insert: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string | null
          device_category?: string | null
          ended_at?: string | null
          environment?: string | null
          exit_page?: string | null
          game_completion_count?: number | null
          game_start_count?: number | null
          identity_key?: string | null
          is_engaged?: boolean | null
          is_internal?: boolean | null
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string | null
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number | null
          measurement_quality?: string | null
          operating_system?: string | null
          pageview_count?: number | null
          produced_5of5?: boolean | null
          referrer_domain?: string | null
          session_id?: string | null
          source?: string | null
          started_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Update: {
          active_duration_ms?: number | null
          analytics_day?: string | null
          anonymous_id?: string | null
          browser_family?: string | null
          created_at?: string | null
          device_category?: string | null
          ended_at?: string | null
          environment?: string | null
          exit_page?: string | null
          game_completion_count?: number | null
          game_start_count?: number | null
          identity_key?: string | null
          is_engaged?: boolean | null
          is_internal?: boolean | null
          is_new_visitor?: boolean | null
          landing_page?: string | null
          last_activity_at?: string | null
          max_scroll_depth?: number | null
          meaningful_interaction_count?: number | null
          measurement_quality?: string | null
          operating_system?: string | null
          pageview_count?: number | null
          produced_5of5?: boolean | null
          referrer_domain?: string | null
          session_id?: string | null
          source?: string | null
          started_at?: string | null
          updated_at?: string | null
          user_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          viewport_group?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      analytics_card_performance: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: {
          avg_position: number
          completions: number
          ctr: number
          first_selected: number
          game_key: string
          impression_to_start: number
          impressions: number
          meaningful_starts: number
          selections: number
          unique_viewers: number
        }[]
      }
      analytics_daily_five: {
        Args: { p_day: string; p_include_internal?: boolean }
        Returns: Json
      }
      analytics_daily_overview: {
        Args: { p_day: string; p_include_internal?: boolean }
        Returns: Json
      }
      analytics_data_quality: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      analytics_day: { Args: { ts: string }; Returns: string }
      analytics_error_log: {
        Args: {
          p_from: string
          p_include_internal?: boolean
          p_limit?: number
          p_to: string
        }
        Returns: {
          app_version: string
          browser_family: string
          detail: Json
          device_category: string
          game_key: string
          identity_key: string
          is_internal: boolean
          kind: string
          label: string
          occurred_at: string
          page_path: string
          session_id: string
        }[]
      }
      analytics_funnel: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: Json
      }
      analytics_game_window: {
        Args: {
          p_from: string
          p_game: string
          p_include_internal?: boolean
          p_to: string
        }
        Returns: Json
      }
      analytics_homepage_daily: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: {
          analytics_day: string
          bounce_sessions: number
          card_impressions: number
          completions: number
          engaged_sessions: number
          five_of_five: number
          game_selections: number
          meaningful_starts: number
          median_active_ms: number
          new_visitors: number
          pageviews: number
          pwa_installs: number
          pwa_prompts: number
          returning_visitors: number
          sessions: number
          share_success: number
          solvers_with_completion: number
          unique_visitors: number
        }[]
      }
      analytics_play_times: {
        Args: {
          p_from: string
          p_include_internal?: boolean
          p_slot_minutes?: number
          p_to: string
        }
        Returns: Json
      }
      analytics_realtime: { Args: Record<PropertyKey, never>; Returns: Json }
      analytics_retention: {
        Args: { p_from: string; p_to: string }
        Returns: {
          cohort_day: string
          cohort_size: number
          d1: number
          d14: number
          d2: number
          d30: number
          d7: number
        }[]
      }
      analytics_routes: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: {
          entrances: number
          error_rate: number
          exits: number
          page_path: string
          pageviews: number
          technical_errors: number
          unique_visitors: number
        }[]
      }
      analytics_site_hosts: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: {
          completions: number
          environment: string
          five_of_five: number
          game_starts: number
          pageviews: number
          sessions: number
          site_host: string
          visitors: number
        }[]
      }
      analytics_technical_health: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: Json
      }
      analytics_traffic_sources: {
        Args: { p_from: string; p_include_internal?: boolean; p_to: string }
        Returns: {
          avg_completed: number
          campaign: string
          completions: number
          five_of_five: number
          game_starts: number
          medium: string
          referrer_domain: string
          sessions: number
          shares: number
          source: string
          visitors: number
        }[]
      }
      assign_puzzle_number: {
        Args: {
          p_game_type: string
          p_publication_date: string
          p_puzzle_id: string
          p_status?: string
          p_theme?: string
          p_title?: string
        }
        Returns: {
          first_time: boolean
          puzzle_number: number
        }[]
      }
      canonical_game_key: { Args: { p_key: string }; Returns: string }
      cron_token_valid: {
        Args: { p_key: string; p_token: string }
        Returns: boolean
      }
      get_app_secret: { Args: { p_key: string }; Returns: string }
      set_app_secret_if_absent: {
        Args: { p_key: string; p_value: string }
        Returns: string
      }
      streak_qualify: {
        Args: {
          p_edition: string
          p_game: string
          p_player_id: string
          p_user_id?: string
        }
        Returns: Json
      }
      top5_editorial_approve_quote: {
        Args: { p_date: string; p_text: string }
        Returns: Json
      }
      top5_editorial_norm: { Args: { p: string }; Returns: string }
      top5_editorial_schedule_song: {
        Args: {
          p_artist: string
          p_artwork_url: string
          p_category: string
          p_clip_start_ms: number
          p_date: string
          p_itunes_id: number
          p_preview_url: string
          p_title: string
        }
        Returns: Json
      }
    }
    Enums: {
      game_type:
        | "povezave"
        | "casovnica"
        | "vijuga"
        | "flux"
        | "planinka"
        | "odmev"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      game_type: [
        "povezave",
        "casovnica",
        "vijuga",
        "flux",
        "planinka",
        "odmev",
      ],
    },
  },
} as const
