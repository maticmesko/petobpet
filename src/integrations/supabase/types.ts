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
      casovnica_events: {
        Row: {
          created_at: string
          icon: string
          id: string
          items: Json
          theme: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          icon?: string
          id?: string
          items: Json
          theme: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          icon?: string
          id?: string
          items?: Json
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
          created_at: string
          itunes_track_id: number | null
          preview_url: string
          puzzle_date: string
          title: string
          updated_at: string
        }
        Insert: {
          artist: string
          artwork_url?: string | null
          category: string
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
          created_at?: string
          itunes_track_id?: number | null
          preview_url?: string
          puzzle_date?: string
          title?: string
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
      flux_boards: {
        Row: {
          created_at: string
          id: string
          initial: boolean[]
          size: number
        }
        Insert: {
          created_at?: string
          id?: string
          initial: boolean[]
          size?: number
        }
        Update: {
          created_at?: string
          id?: string
          initial?: boolean[]
          size?: number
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
      planinka_events: {
        Row: {
          checkpoints: Json
          created_at: string
          difficulty: number
          id: string
          name: string | null
          peak: string
          size: number
          solution: Json
          updated_at: string
        }
        Insert: {
          checkpoints: Json
          created_at?: string
          difficulty?: number
          id?: string
          name?: string | null
          peak: string
          size: number
          solution: Json
          updated_at?: string
        }
        Update: {
          checkpoints?: Json
          created_at?: string
          difficulty?: number
          id?: string
          name?: string | null
          peak?: string
          size?: number
          solution?: Json
          updated_at?: string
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
          groups: Json
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          groups: Json
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          groups?: Json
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
      puzzle_archive_entries: {
        Row: {
          created_at: string
          deleted_at: string | null
          first_published_at: string | null
          game_type: string
          id: string
          publication_date: string | null
          puzzle_id: string
          puzzle_number: number
          status: string
          theme: string | null
          title: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          first_published_at?: string | null
          game_type: string
          id?: string
          publication_date?: string | null
          puzzle_id: string
          puzzle_number: number
          status?: string
          theme?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          first_published_at?: string | null
          game_type?: string
          id?: string
          publication_date?: string | null
          puzzle_id?: string
          puzzle_number?: number
          status?: string
          theme?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      puzzle_number_counters: {
        Row: {
          game_type: string
          last_number: number
          updated_at: string
        }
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
      timeline_items: {
        Row: {
          category: string | null
          created_at: string
          fact: string | null
          id: string
          label: string
          year: number
        }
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
      vijuga_events: {
        Row: {
          created_at: string
          grid: string[]
          icon: string
          id: string
          theme: string
          updated_at: string
          words: Json
        }
        Insert: {
          created_at?: string
          grid?: string[]
          icon?: string
          id?: string
          theme: string
          updated_at?: string
          words?: Json
        }
        Update: {
          created_at?: string
          grid?: string[]
          icon?: string
          id?: string
          theme?: string
          updated_at?: string
          words?: Json
        }
        Relationships: []
      }
      wend_puzzles: {
        Row: {
          created_at: string
          grid: string[]
          id: string
          theme: string
          words: Json
        }
        Insert: {
          created_at?: string
          grid: string[]
          id?: string
          theme: string
          words: Json
        }
        Update: {
          created_at?: string
          grid?: string[]
          id?: string
          theme?: string
          words?: Json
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
          points: Json
          size: number
          solution: Json
        }
        Insert: {
          created_at?: string
          id?: string
          peak_name: string
          points: Json
          size?: number
          solution: Json
        }
        Update: {
          created_at?: string
          id?: string
          peak_name?: string
          points?: Json
          size?: number
          solution?: Json
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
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
      streak_qualify: {
        Args: {
          p_edition: string
          p_game: string
          p_player_id: string
          p_user_id?: string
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
