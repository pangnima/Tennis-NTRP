// ⚠ 생성물 — 직접 고치지 않는다. Supabase MCP `generate_typescript_types`(dev)의 출력을 그대로 붙여 넣는다.
// 생성기가 떨어뜨리는 nullable(함수 인자·반환)은 `supabase.ts`의 덮어쓰기 층이 바로잡는다. 절차: docs/setup-and-release.md 「DB 타입 다시 만들기」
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
      club_applications: {
        Row: {
          club_id: string
          created_at: string
          note: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          club_id: string
          created_at?: string
          note?: string | null
          user_id: string
        }
        Update: {
          club_id?: string
          created_at?: string
          note?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_applications_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      club_members: {
        Row: {
          club_id: string
          joined_at: string
          muted_notifications: boolean
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          club_id: string
          joined_at?: string
          muted_notifications?: boolean
          role?: string
          user_id: string
        }
        Update: {
          club_id?: string
          joined_at?: string
          muted_notifications?: boolean
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "club_members_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      club_recurring_templates: {
        Row: {
          capacity: number
          club_id: string
          court_fee: number | null
          court_name: string
          court_no: string | null
          created_at: string
          duration_minutes: number
          id: string
          match_type: string
          notes: string | null
          start_time: string
          surface: string
          title: string
          updated_at: string
          updated_by: string | null
          weekday: number
        }
        ComputedFields: never
        Insert: {
          capacity: number
          club_id: string
          court_fee?: number | null
          court_name: string
          court_no?: string | null
          created_at?: string
          duration_minutes?: number
          id?: string
          match_type: string
          notes?: string | null
          start_time: string
          surface: string
          title: string
          updated_at?: string
          updated_by?: string | null
          weekday: number
        }
        Update: {
          capacity?: number
          club_id?: string
          court_fee?: number | null
          court_name?: string
          court_no?: string | null
          created_at?: string
          duration_minutes?: number
          id?: string
          match_type?: string
          notes?: string | null
          start_time?: string
          surface?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "club_recurring_templates_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "club_recurring_templates_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      club_secrets: {
        Row: {
          club_id: string
          invite_token: string | null
        }
        ComputedFields: never
        Insert: {
          club_id: string
          invite_token?: string | null
        }
        Update: {
          club_id?: string
          invite_token?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "club_secrets_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: true
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
        ]
      }
      clubs: {
        Row: {
          closed_at: string | null
          created_at: string
          hidden_at: string | null
          id: string
          intro: string | null
          is_listed: boolean
          logo_path: string | null
          member_count: number
          name: string
          region: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          intro?: string | null
          is_listed?: boolean
          logo_path?: string | null
          member_count?: number
          name: string
          region: string
          updated_at?: string | null
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          hidden_at?: string | null
          id?: string
          intro?: string | null
          is_listed?: boolean
          logo_path?: string | null
          member_count?: number
          name?: string
          region?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      conversation_reads: {
        Row: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          last_read_at: string
          user_id: string
        }
        Update: {
          conversation_id?: string
          last_read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversation_reads_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversation_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      conversations: {
        Row: {
          created_at: string
          id: string
          kind: string
          last_message_at: string | null
          user_high: string
          user_low: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind?: string
          last_message_at?: string | null
          user_high: string
          user_low: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          last_message_at?: string | null
          user_high?: string
          user_low?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversations_user_high_fkey"
            columns: ["user_high"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversations_user_low_fkey"
            columns: ["user_low"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      court_aliases: {
        Row: {
          alias: string
          court_id: string
          created_at: string
          key: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          court_id: string
          created_at?: string
          key: string
        }
        Update: {
          alias?: string
          court_id?: string
          created_at?: string
          key?: string
        }
        Relationships: [
          {
            foreignKeyName: "court_aliases_court_id_fkey"
            columns: ["court_id"]
            isOneToOne: false
            referencedRelation: "courts"
            referencedColumns: ["id"]
          },
        ]
      }
      courts: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "courts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_group_members: {
        Row: {
          added_at: string
          friend_id: string
          group_id: string
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          friend_id: string
          group_id: string
          owner_id: string
        }
        Update: {
          added_at?: string
          friend_id?: string
          group_id?: string
          owner_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_group_members_friend_id_fkey"
            columns: ["friend_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "friend_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_group_members_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_groups: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "friend_groups_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_invite_tokens: {
        Row: {
          rotated_at: string
          token: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          rotated_at?: string
          token?: string | null
          user_id: string
        }
        Update: {
          rotated_at?: string
          token?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_invite_tokens_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          created_at: string
          from_id: string
          to_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          from_id: string
          to_id: string
        }
        Update: {
          created_at?: string
          from_id?: string
          to_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_requests_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          user_high: string
          user_low: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_high: string
          user_low: string
        }
        Update: {
          created_at?: string
          user_high?: string
          user_low?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_user_high_fkey"
            columns: ["user_high"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_low_fkey"
            columns: ["user_low"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      game_edits: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: NonNullable<Json>
          court_name: string | null
          court_no: string | null
          created_at: string
          game_id: string
          id: string
          match_id: string | null
          match_type: string
          member_ids: string[]
          played_at: string
          played_time: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before: NonNullable<Json>
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          game_id: string
          id?: string
          match_id?: string | null
          match_type: string
          member_ids?: string[]
          played_at: string
          played_time?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: NonNullable<Json>
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          game_id?: string
          id?: string
          match_id?: string | null
          match_type?: string
          member_ids?: string[]
          played_at?: string
          played_time?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_edits_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_edits_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      game_players: {
        Row: {
          game_id: string
          gender: string | null
          hand: string | null
          name: string
          ntrp: number | null
          slot: number
          team: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          game_id: string
          gender?: string | null
          hand?: string | null
          name: string
          ntrp?: number | null
          slot: number
          team: number
          user_id?: string | null
        }
        Update: {
          game_id?: string
          gender?: string | null
          hand?: string | null
          name?: string
          ntrp?: number | null
          slot?: number
          team?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_players_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          court_name: string | null
          court_no: string | null
          created_at: string
          created_by: string
          duration_minutes: number | null
          id: string
          locked_at: string | null
          match_id: string | null
          match_type: string
          notes: string | null
          played_at: string
          played_time: string | null
          sets: NonNullable<Json>
          surface: string | null
          updated_at: string | null
          updated_by: string | null
          game_end_at: string | null
        }
        ComputedFields: "game_end_at"
        Insert: {
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          created_by: string
          duration_minutes?: number | null
          id?: string
          locked_at?: string | null
          match_id?: string | null
          match_type: string
          notes?: string | null
          played_at: string
          played_time?: string | null
          sets: NonNullable<Json>
          surface?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Update: {
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          created_by?: string
          duration_minutes?: number | null
          id?: string
          locked_at?: string | null
          match_id?: string | null
          match_type?: string
          notes?: string | null
          played_at?: string
          played_time?: string | null
          sets?: NonNullable<Json>
          surface?: string | null
          updated_at?: string | null
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "games_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "games_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "games_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      match_applications: {
        Row: {
          created_at: string
          match_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          match_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          match_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_applications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_applications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      match_comments: {
        Row: {
          author_id: string | null
          body: string | null
          created_at: string
          event: string | null
          id: string
          kind: string
          match_id: string
          payload: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body?: string | null
          created_at?: string
          event?: string | null
          id?: string
          kind?: string
          match_id: string
          payload?: NonNullable<Json>
        }
        Update: {
          author_id?: string | null
          body?: string | null
          created_at?: string
          event?: string | null
          id?: string
          kind?: string
          match_id?: string
          payload?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "match_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_comments_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_guests: {
        Row: {
          added_by: string | null
          created_at: string
          gender: string | null
          hand: string | null
          id: string
          match_id: string
          name: string
          ntrp: number
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          gender?: string | null
          hand?: string | null
          id?: string
          match_id: string
          name: string
          ntrp: number
        }
        Update: {
          added_by?: string | null
          created_at?: string
          gender?: string | null
          hand?: string | null
          id?: string
          match_id?: string
          name?: string
          ntrp?: number
        }
        Relationships: [
          {
            foreignKeyName: "match_guests_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_guests_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_members: {
        Row: {
          joined_at: string
          match_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          joined_at?: string
          match_id: string
          role?: string
          user_id: string
        }
        Update: {
          joined_at?: string
          match_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_members_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      match_payments: {
        Row: {
          amount: number
          id: string
          match_id: string
          name: string
          paid_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          match_id: string
          name: string
          paid_at?: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          id?: string
          match_id?: string
          name?: string
          paid_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_payments_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      match_secrets: {
        Row: {
          invite_token: string
          match_id: string
          password_hash: string | null
        }
        ComputedFields: never
        Insert: {
          invite_token?: string
          match_id: string
          password_hash?: string | null
        }
        Update: {
          invite_token?: string
          match_id?: string
          password_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_secrets_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_settlements: {
        Row: {
          amount: number
          closed_at: string | null
          match_id: string
          payee_id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          closed_at?: string | null
          match_id: string
          payee_id: string
          started_at?: string
        }
        Update: {
          amount?: number
          closed_at?: string | null
          match_id?: string
          payee_id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_settlements_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_settlements_payee_id_fkey"
            columns: ["payee_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          capacity: number
          closed_at: string | null
          club_id: string | null
          club_only: boolean
          confirmed_at: string | null
          court_fee: number | null
          court_name: string | null
          court_no: string | null
          created_at: string
          duration_minutes: number
          host_id: string
          id: string
          is_listed: boolean
          match_type: string
          notes: string | null
          played_at: string
          played_time: string | null
          surface: string | null
          title: string | null
          match_auto_confirm_at: string | null
          match_end_at: string | null
          match_start_at: string | null
        }
        ComputedFields:
          | "match_auto_confirm_at"
          | "match_end_at"
          | "match_start_at"
        Insert: {
          capacity: number
          closed_at?: string | null
          club_id?: string | null
          club_only?: boolean
          confirmed_at?: string | null
          court_fee?: number | null
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          duration_minutes?: number
          host_id: string
          id?: string
          is_listed?: boolean
          match_type: string
          notes?: string | null
          played_at: string
          played_time?: string | null
          surface?: string | null
          title?: string | null
        }
        Update: {
          capacity?: number
          closed_at?: string | null
          club_id?: string | null
          club_only?: boolean
          confirmed_at?: string | null
          court_fee?: number | null
          court_name?: string | null
          court_no?: string | null
          created_at?: string
          duration_minutes?: number
          host_id?: string
          id?: string
          is_listed?: boolean
          match_type?: string
          notes?: string | null
          played_at?: string
          played_time?: string | null
          surface?: string | null
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_host_id_fkey"
            columns: ["host_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          body: string
          conversation_id: string
          created_at: string
          hidden_at: string | null
          id: string
          sender_id: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          conversation_id: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          sender_id?: string | null
        }
        Update: {
          body?: string
          conversation_id?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          sender_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_user_id: string | null
          created_at: string
          dedupe_key: string | null
          game_id: string | null
          id: string
          match_id: string | null
          payload: NonNullable<Json>
          read_at: string | null
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          game_id?: string | null
          id?: string
          match_id?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          type: string
          user_id: string
        }
        Update: {
          actor_user_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          game_id?: string | null
          id?: string
          match_id?: string | null
          payload?: NonNullable<Json>
          read_at?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_bodies: {
        Row: {
          body: string
          image_paths: string[]
          post_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          image_paths?: string[]
          post_id: string
        }
        Update: {
          body?: string
          image_paths?: string[]
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bodies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string | null
          body: string
          created_at: string
          hidden_at: string | null
          id: string
          parent_id: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          body: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          post_id: string
        }
        Update: {
          author_id?: string | null
          body?: string
          created_at?: string
          hidden_at?: string | null
          id?: string
          parent_id?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_secrets: {
        Row: {
          password_hash: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          password_hash: string
          post_id: string
        }
        Update: {
          password_hash?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_secrets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: true
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_unlocks: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_unlocks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_unlocks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string | null
          category: string
          club_id: string | null
          comment_count: number
          created_at: string
          hidden_at: string | null
          id: string
          image_count: number
          is_secret: boolean
          match_id: string | null
          title: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          category: string
          club_id?: string | null
          comment_count?: number
          created_at?: string
          hidden_at?: string | null
          id?: string
          image_count?: number
          is_secret?: boolean
          match_id?: string | null
          title: string
          updated_at?: string | null
        }
        Update: {
          author_id?: string | null
          category?: string
          club_id?: string | null
          comment_count?: number
          created_at?: string
          hidden_at?: string | null
          id?: string
          image_count?: number
          is_secret?: boolean
          match_id?: string | null
          title?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_club_id_fkey"
            columns: ["club_id"]
            isOneToOne: false
            referencedRelation: "clubs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      racket_usage_logs: {
        Row: {
          created_at: string
          game_delta: number
          id: string
          kind: string
          occurred_on: string
          racket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game_delta?: number
          id?: string
          kind: string
          occurred_on: string
          racket_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          game_delta?: number
          id?: string
          kind?: string
          occurred_on?: string
          racket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "racket_usage_logs_racket_id_fkey"
            columns: ["racket_id"]
            isOneToOne: false
            referencedRelation: "rackets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "racket_usage_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rackets: {
        Row: {
          created_at: string
          id: string
          is_primary: boolean
          last_strung_at: string
          name: string
          string_name: string | null
          string_type: string
          target_days: number
          target_games: number
          tension: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_primary?: boolean
          last_strung_at: string
          name: string
          string_name?: string | null
          string_type: string
          target_days: number
          target_games: number
          tension?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_primary?: boolean
          last_strung_at?: string
          name?: string
          string_name?: string | null
          string_type?: string
          target_days?: number
          target_games?: number
          tension?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rackets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      reports: {
        Row: {
          created_at: string
          id: string
          note: string | null
          reason: string
          reporter_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          snapshot: NonNullable<Json>
          status: string
          target_author_id: string | null
          target_id: string
          target_kind: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          note?: string | null
          reason: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot: NonNullable<Json>
          status?: string
          target_author_id?: string | null
          target_id: string
          target_kind: string
        }
        Update: {
          created_at?: string
          id?: string
          note?: string | null
          reason?: string
          reporter_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          snapshot?: NonNullable<Json>
          status?: string
          target_author_id?: string | null
          target_id?: string
          target_kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reports_target_author_id_fkey"
            columns: ["target_author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      request_keys: {
        Row: {
          created_at: string
          key: string
          result: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          result?: Json | null
          user_id: string
        }
        Update: {
          created_at?: string
          key?: string
          result?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "request_keys_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rpc_rate_limits: {
        Row: {
          bucket: string
          hits: number
          subject: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket: string
          hits?: number
          subject: string
          window_start?: string
        }
        Update: {
          bucket?: string
          hits?: number
          subject?: string
          window_start?: string
        }
        Relationships: []
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_payout_accounts: {
        Row: {
          account_last4: string
          account_number_enc: string
          bank: string
          holder: string
          pay_link: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_last4: string
          account_number_enc: string
          bank: string
          holder: string
          pay_link?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          account_last4?: string
          account_number_enc?: string
          bank?: string
          holder?: string
          pay_link?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_payout_accounts_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          created_at: string
          deleted_at: string | null
          dominant_hand: string | null
          email: string
          friend_policy: string
          gender: string | null
          id: string
          login_id: string | null
          message_policy: string
          name: string
          nickname: string
          ntrp: number | null
          personal_ntrp: number | null
          personal_step: number | null
          phone: string | null
          profile_image: string | null
          push_muted_groups: string[]
          racket_brand: string | null
          racket_model: string | null
          role: string
          stats_hidden: boolean
          tennis_start_date: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          dominant_hand?: string | null
          email: string
          friend_policy?: string
          gender?: string | null
          id: string
          login_id?: string | null
          message_policy?: string
          name: string
          nickname: string
          ntrp?: number | null
          personal_ntrp?: number | null
          personal_step?: number | null
          phone?: string | null
          profile_image?: string | null
          push_muted_groups?: string[]
          racket_brand?: string | null
          racket_model?: string | null
          role?: string
          stats_hidden?: boolean
          tennis_start_date?: string | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          dominant_hand?: string | null
          email?: string
          friend_policy?: string
          gender?: string | null
          id?: string
          login_id?: string | null
          message_policy?: string
          name?: string
          nickname?: string
          ntrp?: number | null
          personal_ntrp?: number | null
          personal_step?: number | null
          phone?: string | null
          profile_image?: string | null
          push_muted_groups?: string[]
          racket_brand?: string | null
          racket_model?: string | null
          role?: string
          stats_hidden?: boolean
          tennis_start_date?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_friend_invite: { Args: { p_token: string }; Returns: string }
      add_match_comment: {
        Args: { p_body: string; p_match_id: string }
        Returns: string
      }
      add_match_comment_once: {
        Args: { p_body: string; p_match_id: string; p_request_key: string }
        Returns: string
      }
      add_match_guest: {
        Args: {
          p_gender?: string
          p_hand?: string
          p_match_id: string
          p_name: string
          p_ntrp: number
        }
        Returns: string
      }
      add_match_members: {
        Args: { p_match_id: string; p_user_ids: string[] }
        Returns: number
      }
      add_post_comment: {
        Args: { p_body: string; p_post_id: string }
        Returns: string
      }
      add_post_comment_once: {
        Args: { p_body: string; p_post_id: string; p_request_key: string }
        Returns: string
      }
      add_post_reply: {
        Args: { p_body: string; p_parent_id: string }
        Returns: string
      }
      add_post_reply_once: {
        Args: { p_body: string; p_parent_id: string; p_request_key: string }
        Returns: string
      }
      add_racket_lesson: { Args: { p_racket_id: string }; Returns: string }
      admin_court_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_hide_content: {
        Args: { p_kind: string; p_target_id: string }
        Returns: undefined
      }
      admin_report_list: { Args: { p_status?: string }; Returns: Json }
      apply_club: {
        Args: { p_club_id: string; p_note?: string }
        Returns: undefined
      }
      apply_match: { Args: { p_match_id: string }; Returns: undefined }
      assert_can_write: { Args: Record<PropertyKey, never>; Returns: string }
      assert_club_input: {
        Args: { p_intro: string; p_name: string; p_region: string }
        Returns: undefined
      }
      assert_club_room: { Args: { p_user_id: string }; Returns: undefined }
      assert_payment_not_settled: {
        Args: { p_guest_name: string; p_match_id: string; p_user_id: string }
        Returns: undefined
      }
      assert_post_input: {
        Args: {
          p_body: string
          p_category: string
          p_keep_match?: string
          p_match_id: string
          p_title: string
          p_uid: string
        }
        Returns: undefined
      }
      block_peer_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      can_read_post: { Args: { p_post_id: string }; Returns: boolean }
      can_see_game: { Args: { p_game_id: string }; Returns: boolean }
      can_see_match: { Args: { p_match_id: string }; Returns: boolean }
      cancel_application: { Args: { p_match_id: string }; Returns: undefined }
      cancel_club_application: {
        Args: { p_club_id: string }
        Returns: undefined
      }
      cancel_friend_request: { Args: { p_user_id: string }; Returns: undefined }
      canonical_court_name: { Args: { p_name: string }; Returns: string }
      claim_match_guest: {
        Args: { p_guest_id?: string; p_guest_name?: string; p_token: string }
        Returns: Json
      }
      claim_request_key: { Args: { p_request_key: string }; Returns: Json }
      cleanup_notifications: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      clear_match_applications: {
        Args: { p_actor: string; p_match_id: string; p_reason: string }
        Returns: undefined
      }
      clear_my_push_subscriptions: {
        Args: { p_keep_endpoint?: string }
        Returns: number
      }
      club_payload: { Args: { p_club_id: string }; Returns: Json }
      court_key: { Args: { p: string }; Returns: string }
      create_club: {
        Args: {
          p_intro: string
          p_listed: boolean
          p_name: string
          p_region: string
        }
        Returns: string
      }
      create_club_match: {
        Args: {
          p_capacity?: number
          p_club_id: string
          p_club_only: boolean
          p_court_fee?: number
          p_court_name: string
          p_court_no?: string
          p_duration_minutes: number
          p_invitee_ids?: string[]
          p_match_type: string
          p_notes: string
          p_played_at: string
          p_played_time: string
          p_surface: string
          p_title: string
        }
        Returns: string
      }
      create_club_once: {
        Args: {
          p_intro: string
          p_listed: boolean
          p_name: string
          p_region: string
          p_request_key: string
        }
        Returns: string
      }
      create_club_post: {
        Args: {
          p_body: string
          p_category: string
          p_club_id: string
          p_title: string
        }
        Returns: string
      }
      create_club_post_once: {
        Args: {
          p_body: string
          p_category: string
          p_club_id: string
          p_request_key: string
          p_title: string
        }
        Returns: string
      }
      create_friend_group: { Args: { p_name: string }; Returns: string }
      create_match: {
        Args: {
          p_capacity?: number
          p_court_fee?: number
          p_court_name: string
          p_court_no?: string
          p_duration_minutes: number
          p_invitee_ids?: string[]
          p_listed: boolean
          p_match_type: string
          p_notes: string
          p_password?: string
          p_played_at: string
          p_played_time: string
          p_surface: string
          p_title: string
        }
        Returns: string
      }
      create_post: {
        Args: {
          p_body: string
          p_category: string
          p_match_id?: string
          p_password?: string
          p_title: string
        }
        Returns: string
      }
      create_post_once: {
        Args: {
          p_body: string
          p_category: string
          p_match_id?: string
          p_password?: string
          p_request_key: string
          p_title: string
        }
        Returns: string
      }
      decide_application: {
        Args: { p_approve: boolean; p_match_id: string; p_user_id: string }
        Returns: undefined
      }
      decide_club_application: {
        Args: { p_approve: boolean; p_club_id: string; p_user_id: string }
        Returns: undefined
      }
      delete_club_recurring: { Args: { p_club_id: string }; Returns: undefined }
      delete_friend_group: { Args: { p_group_id: string }; Returns: undefined }
      delete_game: { Args: { p_game_id: string }; Returns: string[] }
      delete_match: { Args: { p_match_id: string }; Returns: undefined }
      delete_match_comment: {
        Args: { p_comment_id: string }
        Returns: undefined
      }
      delete_my_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_my_payout_account: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      delete_post: { Args: { p_post_id: string }; Returns: undefined }
      delete_post_comment: {
        Args: { p_comment_id: string }
        Returns: undefined
      }
      delete_push_subscription: {
        Args: { p_endpoint: string }
        Returns: undefined
      }
      delete_racket: { Args: { p_racket_id: string }; Returns: undefined }
      delete_racket_log: { Args: { p_log_id: string }; Returns: undefined }
      drop_club_member: {
        Args: { p_club_id: string; p_user_id: string }
        Returns: undefined
      }
      drop_departed_lineups: {
        Args: { p_guest_name: string; p_match_id: string; p_user_id: string }
        Returns: undefined
      }
      find_login_id: {
        Args: { p_email: string; p_name: string; p_subject: string }
        Returns: Json
      }
      friend_group_name: { Args: { p_name: string }; Returns: string }
      game_end_at: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["games"]["Row"],
            Database["public"]["Tables"]["games"]["ComputedFields"]
          >
        }
        Returns: string
      }
      game_member_ids: { Args: { p_game_id: string }; Returns: string[] }
      game_snapshot: { Args: { p_game_id: string }; Returns: Json }
      get_club_invite_token: { Args: { p_club_id: string }; Returns: string }
      get_club_rankings: {
        Args: {
          p_club_id: string
          p_kind?: string
          p_min_games?: number
          p_since?: string
        }
        Returns: {
          games: number
          losses: number
          name: string
          nickname: string
          profile_image: string
          rating: number
          step: number
          user_id: string
          wins: number
        }[]
      }
      get_friend_invite: { Args: { p_token: string }; Returns: Json }
      get_invited_club: { Args: { p_token: string }; Returns: Json }
      get_invited_match: {
        Args: { p_guest_id?: string; p_token: string }
        Returns: Json
      }
      get_match_invite_token: { Args: { p_match_id: string }; Returns: string }
      get_match_notes: {
        Args: { p_match_ids: string[] }
        Returns: {
          match_id: string
          notes: string
        }[]
      }
      get_match_pay_link: { Args: { p_match_id: string }; Returns: string }
      get_match_pay_provider: { Args: { p_match_id: string }; Returns: string }
      get_match_payout_account: {
        Args: { p_match_id: string }
        Returns: {
          account_number: string
          bank: string
          holder: string
        }[]
      }
      get_match_payout_hint: {
        Args: { p_match_id: string }
        Returns: {
          bank: string
          holder: string
          last4: string
        }[]
      }
      get_member_rankings: {
        Args: { p_kind?: string; p_limit?: number; p_min_games?: number }
        Returns: {
          games: number
          losses: number
          name: string
          nickname: string
          profile_image: string
          rating: number
          step: number
          user_id: string
          wins: number
        }[]
      }
      get_message_threads: {
        Args: { p_limit?: number }
        Returns: {
          last_at: string
          last_body: string
          last_mine: boolean
          peer_deleted: boolean
          peer_id: string
          peer_image: string
          peer_name: string
          peer_nickname: string
          unread: boolean
        }[]
      }
      get_my_account: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          login_id: string
          phone: string
        }[]
      }
      get_my_club_mute: { Args: { p_club_id: string }; Returns: boolean }
      get_my_friend_invite: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_my_pay_link: { Args: Record<PropertyKey, never>; Returns: string }
      get_my_payout_account: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_number: string
          bank: string
          holder: string
          updated_at: string
        }[]
      }
      get_my_push_muted_groups: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_push_jobs: {
        Args: { p_ids: string[] }
        Returns: {
          actor_user_id: string
          created_at: string
          game_id: string
          match_id: string
          notification_id: string
          payload: Json
          subscriptions: Json
          type: string
          user_id: string
        }[]
      }
      get_user_games: { Args: { p_user_id: string }; Returns: Json }
      hangul_choseong: { Args: { p: string }; Returns: string }
      has_push_subscription: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      has_unread_messages: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      hash_match_password: { Args: { p_password: string }; Returns: string }
      insert_game_players:
        | {
            Args: {
              p_doubles: boolean
              p_game_id: string
              p_players: Json
              p_prev?: Json
            }
            Returns: string[]
          }
        | {
            Args: {
              p_doubles: boolean
              p_game_id: string
              p_players: Json
              p_prev: Json
              p_require_member: boolean
            }
            Returns: string[]
          }
      insert_match_guest: {
        Args: {
          p_added_by: string
          p_gender: string
          p_hand: string
          p_match_id: string
          p_name: string
          p_ntrp: number
        }
        Returns: string
      }
      insert_system_comment: {
        Args: {
          p_actor: string
          p_event: string
          p_match_id: string
          p_payload?: Json
        }
        Returns: string
      }
      is_active_member: { Args: { p_user_id: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_club_logo_owner: { Args: { p_name: string }; Returns: boolean }
      is_club_officer: { Args: { p_club_id: string }; Returns: boolean }
      is_conversation_member: {
        Args: { p_conversation_id: string }
        Returns: boolean
      }
      is_email_taken: { Args: { p_email: string }; Returns: boolean }
      is_login_id_taken: { Args: { p_login_id: string }; Returns: boolean }
      is_match_member: { Args: { p_match_id: string }; Returns: boolean }
      is_nickname_taken: {
        Args: { p_exclude_user_id?: string; p_nickname: string }
        Returns: boolean
      }
      is_push_notification: {
        Args: { p_match_id: string; p_payload: Json; p_type: string }
        Returns: boolean
      }
      is_push_type: { Args: { p_type: string }; Returns: boolean }
      join_club: { Args: { p_token: string }; Returns: string }
      join_match: {
        Args: { p_match_id?: string; p_password?: string; p_token?: string }
        Returns: Json
      }
      join_match_as_guest: {
        Args: {
          p_gender?: string
          p_hand?: string
          p_name: string
          p_ntrp: number
          p_token: string
        }
        Returns: Json
      }
      keep_request_result: {
        Args: { p_id: string; p_request_key: string }
        Returns: undefined
      }
      leave_club: { Args: { p_club_id: string }; Returns: undefined }
      leave_match: { Args: { p_match_id: string }; Returns: undefined }
      leave_match_as_guest: {
        Args: { p_guest_id: string; p_token: string }
        Returns: undefined
      }
      link_friends: { Args: { p_a: string; p_b: string }; Returns: undefined }
      lock_club_role: {
        Args: { p_club_id: string; p_min: string }
        Returns: string
      }
      lock_editable_game: {
        Args: { p_game_id: string }
        Returns: {
          court_name: string | null
          court_no: string | null
          created_at: string
          created_by: string
          duration_minutes: number | null
          id: string
          locked_at: string | null
          match_id: string | null
          match_type: string
          notes: string | null
          played_at: string
          played_time: string | null
          sets: NonNullable<Json>
          surface: string | null
          updated_at: string | null
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "games"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lock_my_friend_group: {
        Args: { p_group_id: string }
        Returns: {
          created_at: string
          id: string
          name: string
          owner_id: string
          sort_order: number
        }
        SetofOptions: {
          from: "*"
          to: "friend_groups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      lock_my_racket: {
        Args: { p_racket_id: string }
        Returns: {
          created_at: string
          id: string
          is_primary: boolean
          last_strung_at: string
          name: string
          string_name: string | null
          string_type: string
          target_days: number
          target_games: number
          tension: string | null
          updated_at: string | null
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rackets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      log_game_edit: {
        Args: {
          p_action: string
          p_actor: string
          p_after: Json
          p_before: Json
          p_game: Omit<
            Database["public"]["Tables"]["games"]["Row"],
            Database["public"]["Tables"]["games"]["ComputedFields"]
          >
        }
        Returns: undefined
      }
      mark_conversation_read: { Args: { p_peer: string }; Returns: undefined }
      mark_notifications_read: { Args: { p_ids?: string[] }; Returns: number }
      mark_racket_restrung: {
        Args: { p_date: string; p_racket_id: string }
        Returns: undefined
      }
      match_auto_confirm_at: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["matches"]["Row"],
            Database["public"]["Tables"]["matches"]["ComputedFields"]
          >
        }
        Returns: string
      }
      match_end_at: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["matches"]["Row"],
            Database["public"]["Tables"]["matches"]["ComputedFields"]
          >
        }
        Returns: string
      }
      match_headcount: { Args: { p_match_id: string }; Returns: number }
      match_is_full: { Args: { p_match_id: string }; Returns: boolean }
      match_settlement_dues: { Args: { p_match_id: string }; Returns: number }
      match_settlement_open: { Args: { p_match_id: string }; Returns: boolean }
      match_start_at: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["matches"]["Row"],
            Database["public"]["Tables"]["matches"]["ComputedFields"]
          >
        }
        Returns: string
      }
      merge_court_names: {
        Args: { p_names: string[]; p_official: string }
        Returns: Json
      }
      my_club_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      normalize_game_sets: {
        Args: { p_allow_empty?: boolean; p_doubles: boolean; p_sets: Json }
        Returns: Json
      }
      normalize_match_title: { Args: { p_title: string }; Returns: string }
      notification_push_group: { Args: { p_type: string }; Returns: string }
      pay_link_provider: { Args: { p_link: string }; Returns: string }
      payout_account_key: { Args: Record<PropertyKey, never>; Returns: string }
      prune_push_subscriptions: {
        Args: { p_endpoints: string[] }
        Returns: number
      }
      record_game: {
        Args: {
          p_court_name: string
          p_court_no: string
          p_duration_minutes: number
          p_games: Json
          p_match_type: string
          p_notes: string
          p_played_at: string
          p_played_time: string
          p_surface: string
        }
        Returns: Json
      }
      record_game_once: {
        Args: {
          p_court_name: string
          p_court_no: string
          p_duration_minutes: number
          p_games: Json
          p_match_type: string
          p_notes: string
          p_played_at: string
          p_played_time: string
          p_request_key: string
          p_surface: string
        }
        Returns: Json
      }
      remove_club_member: {
        Args: { p_club_id: string; p_user_id: string }
        Returns: undefined
      }
      remove_court_alias: { Args: { p_key: string }; Returns: undefined }
      remove_friend: { Args: { p_user_id: string }; Returns: undefined }
      remove_match_guest: { Args: { p_guest_id: string }; Returns: undefined }
      remove_match_member: {
        Args: { p_match_id: string; p_user_id: string }
        Returns: undefined
      }
      rename_court: {
        Args: { p_court_id: string; p_name: string }
        Returns: Json
      }
      rename_friend_group: {
        Args: { p_group_id: string; p_name: string }
        Returns: undefined
      }
      reorder_friend_groups: {
        Args: { p_group_ids: string[] }
        Returns: undefined
      }
      report_content: {
        Args: {
          p_kind: string
          p_note?: string
          p_reason: string
          p_target_id: string
        }
        Returns: undefined
      }
      report_target: {
        Args: { p_kind: string; p_target_id: string }
        Returns: {
          author_id: string
          snapshot: Json
        }[]
      }
      request_friend: { Args: { p_user_id: string }; Returns: string }
      resolve_login_email: {
        Args: { p_login_id: string; p_subject: string }
        Returns: string
      }
      resolve_report: {
        Args: { p_action: string; p_report_id: string }
        Returns: undefined
      }
      respond_friend_request: {
        Args: { p_accept: boolean; p_user_id: string }
        Returns: undefined
      }
      rewrite_court_records: { Args: { p_court_id: string }; Returns: Json }
      run_match_jobs: { Args: Record<PropertyKey, never>; Returns: undefined }
      save_club_recurring: {
        Args: {
          p_capacity: number
          p_club_id: string
          p_court_fee: number
          p_court_name: string
          p_court_no: string
          p_duration_minutes: number
          p_match_type: string
          p_notes: string
          p_start_time: string
          p_surface: string
          p_title: string
          p_weekday: number
        }
        Returns: string
      }
      save_match_games: {
        Args: { p_deletes?: string[]; p_match_id: string; p_upserts: Json }
        Returns: Json
      }
      save_push_subscription: {
        Args: { p_auth: string; p_endpoint: string; p_p256dh: string }
        Returns: undefined
      }
      save_racket: {
        Args: {
          p_last_strung_at: string
          p_name: string
          p_racket_id: string
          p_string_name: string
          p_string_type: string
          p_target_days: number
          p_target_games: number
          p_tension: string
        }
        Returns: string
      }
      search_court_names: {
        Args: { p_limit?: number; p_query?: string }
        Returns: {
          name: string
          official: boolean
          uses: number
          via: string
        }[]
      }
      search_friends_candidates: {
        Args: { p_query: string }
        Returns: {
          accepts: boolean
          name: string
          nickname: string
          profile_image: string
          state: string
          user_id: string
        }[]
      }
      send_message: { Args: { p_body: string; p_to: string }; Returns: string }
      send_message_once: {
        Args: { p_body: string; p_request_key: string; p_to: string }
        Returns: string
      }
      send_notifications: {
        Args: {
          p_actor: string
          p_dedupe_key?: string
          p_game_id: string
          p_match_id: string
          p_payload?: Json
          p_type: string
          p_user_ids: string[]
        }
        Returns: number
      }
      set_club_invite: {
        Args: { p_club_id: string; p_enabled: boolean }
        Returns: string
      }
      set_club_logo: {
        Args: { p_club_id: string; p_path: string }
        Returns: string
      }
      set_club_muted: {
        Args: { p_club_id: string; p_muted: boolean }
        Returns: undefined
      }
      set_club_role: {
        Args: { p_club_id: string; p_role: string; p_user_id: string }
        Returns: undefined
      }
      set_content_hidden: {
        Args: { p_hidden: boolean; p_kind: string; p_target_id: string }
        Returns: undefined
      }
      set_friend_groups: {
        Args: { p_friend_id: string; p_group_ids: string[] }
        Returns: undefined
      }
      set_game_locked: {
        Args: { p_game_id: string; p_locked: boolean }
        Returns: undefined
      }
      set_match_closed: {
        Args: { p_closed: boolean; p_match_id: string }
        Returns: undefined
      }
      set_match_confirmed: {
        Args: { p_confirmed: boolean; p_match_id: string }
        Returns: undefined
      }
      set_match_password: {
        Args: { p_match_id: string; p_password: string }
        Returns: undefined
      }
      set_match_payment: {
        Args: {
          p_guest_name: string
          p_match_id: string
          p_paid: boolean
          p_user_id: string
        }
        Returns: undefined
      }
      set_my_friend_invite: { Args: { p_enabled: boolean }; Returns: string }
      set_my_pay_link: { Args: { p_pay_link: string }; Returns: undefined }
      set_my_payout_account: {
        Args: { p_account_number: string; p_bank: string; p_holder: string }
        Returns: undefined
      }
      set_post_images: {
        Args: { p_paths: string[]; p_post_id: string }
        Returns: string[]
      }
      set_primary_racket: { Args: { p_racket_id: string }; Returns: undefined }
      set_push_group_muted: {
        Args: { p_group: string; p_muted: boolean }
        Returns: string[]
      }
      set_user_block: {
        Args: { p_blocked: boolean; p_user_id: string }
        Returns: undefined
      }
      start_match_settlement: {
        Args: { p_amount: number; p_match_id: string }
        Returns: undefined
      }
      suggest_friends_from_matches: {
        Args: Record<PropertyKey, never>
        Returns: {
          games: number
          last_played_at: string
          name: string
          nickname: string
          profile_image: string
          user_id: string
        }[]
      }
      throttle_hit:
        | {
            Args: { p_bucket: string; p_limit: number; p_window: string }
            Returns: undefined
          }
        | {
            Args: {
              p_bucket: string
              p_limit: number
              p_subject: string
              p_window: string
            }
            Returns: undefined
          }
      throttle_subject: { Args: Record<PropertyKey, never>; Returns: string }
      unlock_post: {
        Args: { p_password: string; p_post_id: string }
        Returns: Json
      }
      update_club: {
        Args: {
          p_club_id: string
          p_intro: string
          p_listed: boolean
          p_name: string
          p_region: string
        }
        Returns: undefined
      }
      update_game: {
        Args: {
          p_court_name?: string
          p_court_no?: string
          p_duration_minutes?: number
          p_game_id: string
          p_notes: string
          p_played_at?: string
          p_played_time?: string
          p_sets: Json
          p_surface?: string
        }
        Returns: string[]
      }
      update_match: {
        Args: {
          p_capacity?: number
          p_court_fee?: number
          p_court_name: string
          p_court_no?: string
          p_duration_minutes: number
          p_listed: boolean
          p_match_id: string
          p_match_type: string
          p_notes: string
          p_password?: string
          p_played_at: string
          p_played_time: string
          p_surface: string
          p_title: string
        }
        Returns: undefined
      }
      update_match_guest: {
        Args: {
          p_gender?: string
          p_guest_id: string
          p_hand?: string
          p_ntrp: number
        }
        Returns: Json
      }
      update_post: {
        Args: {
          p_body: string
          p_category: string
          p_match_id?: string
          p_password?: string
          p_post_id: string
          p_secret?: boolean
          p_title: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
