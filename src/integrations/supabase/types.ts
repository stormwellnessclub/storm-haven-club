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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      account_credit_ledger: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          description: string | null
          gift_card_id: string | null
          id: string
          kind: string
          status: string
          stripe_session_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          gift_card_id?: string | null
          id?: string
          kind: string
          status?: string
          stripe_session_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          description?: string | null
          gift_card_id?: string | null
          id?: string
          kind?: string
          status?: string
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_credit_ledger_gift_card_id_fkey"
            columns: ["gift_card_id"]
            isOneToOne: false
            referencedRelation: "gift_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      achievements: {
        Row: {
          created_at: string | null
          criteria: Json | null
          description: string | null
          icon_url: string | null
          id: string
          is_active: boolean | null
          name: string
          points_reward: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          points_reward?: number | null
        }
        Update: {
          created_at?: string | null
          criteria?: Json | null
          description?: string | null
          icon_url?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          points_reward?: number | null
        }
        Relationships: []
      }
      admin_action_log: {
        Row: {
          action_data: NonNullable<Json>
          action_type: string
          can_undo: boolean
          created_at: string
          id: string
          member_id: string | null
          performed_by: string | null
          undo_expires_at: string | null
          undone_at: string | null
          undone_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_data?: NonNullable<Json>
          action_type: string
          can_undo?: boolean
          created_at?: string
          id?: string
          member_id?: string | null
          performed_by?: string | null
          undo_expires_at?: string | null
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          action_data?: NonNullable<Json>
          action_type?: string
          can_undo?: boolean
          created_at?: string
          id?: string
          member_id?: string | null
          performed_by?: string | null
          undo_expires_at?: string | null
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_action_log_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_action_log_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_action_log_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      agreements: {
        Row: {
          agreement_type: string
          created_at: string
          description: string | null
          display_order: number | null
          effective_date: string | null
          id: string
          is_active: boolean
          is_required: boolean
          pdf_url: string | null
          title: string
          updated_at: string
          version: string | null
        }
        ComputedFields: never
        Insert: {
          agreement_type: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          effective_date?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          pdf_url?: string | null
          title: string
          updated_at?: string
          version?: string | null
        }
        Update: {
          agreement_type?: string
          created_at?: string
          description?: string | null
          display_order?: number | null
          effective_date?: string | null
          id?: string
          is_active?: boolean
          is_required?: boolean
          pdf_url?: string | null
          title?: string
          updated_at?: string
          version?: string | null
        }
        Relationships: []
      }
      ai_workouts: {
        Row: {
          ai_reasoning: string | null
          completed_at: string | null
          created_at: string | null
          difficulty: string | null
          duration_minutes: number | null
          exercises: Json | null
          generated_at: string | null
          id: string
          is_completed: boolean | null
          member_id: string
          workout_name: string
          workout_type: string
        }
        ComputedFields: never
        Insert: {
          ai_reasoning?: string | null
          completed_at?: string | null
          created_at?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          exercises?: Json | null
          generated_at?: string | null
          id?: string
          is_completed?: boolean | null
          member_id: string
          workout_name: string
          workout_type: string
        }
        Update: {
          ai_reasoning?: string | null
          completed_at?: string | null
          created_at?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          exercises?: Json | null
          generated_at?: string | null
          id?: string
          is_completed?: boolean | null
          member_id?: string
          workout_name?: string
          workout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_workouts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workouts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_workouts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      amenity_usage_logs: {
        Row: {
          amenity_type: Database["public"]["Enums"]["amenity_type"]
          check_in_id: string | null
          created_at: string
          duration_minutes: number | null
          id: string
          member_id: string
          notes: string | null
          used_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amenity_type: Database["public"]["Enums"]["amenity_type"]
          check_in_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          member_id: string
          notes?: string | null
          used_at?: string
          user_id: string
        }
        Update: {
          amenity_type?: Database["public"]["Enums"]["amenity_type"]
          check_in_id?: string | null
          created_at?: string
          duration_minutes?: number | null
          id?: string
          member_id?: string
          notes?: string | null
          used_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "amenity_usage_logs_check_in_id_fkey"
            columns: ["check_in_id"]
            isOneToOne: false
            referencedRelation: "check_ins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amenity_usage_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amenity_usage_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "amenity_usage_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      application_status_history: {
        Row: {
          application_id: string
          changed_by: string | null
          created_at: string | null
          id: string
          new_status: string
          notes: string | null
          old_status: string | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_status: string
          notes?: string | null
          old_status?: string | null
        }
        Update: {
          application_id?: string
          changed_by?: string | null
          created_at?: string | null
          id?: string
          new_status?: string
          notes?: string | null
          old_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "application_status_history_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      application_submit_attempts: {
        Row: {
          application_id: string | null
          client_key: string
          created_at: string
          email: string | null
          error_message: string | null
          first_name: string | null
          id: string
          last_name: string | null
          payload: Json | null
          phone: string | null
          status: string
          updated_at: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          client_key: string
          created_at?: string
          email?: string | null
          error_message?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          payload?: Json | null
          phone?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Update: {
          application_id?: string | null
          client_key?: string
          created_at?: string
          email?: string | null
          error_message?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          payload?: Json | null
          phone?: string | null
          status?: string
          updated_at?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      audience_segments: {
        Row: {
          created_at: string
          created_by: string | null
          filters: NonNullable<Json>
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          filters?: NonNullable<Json>
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          filters?: NonNullable<Json>
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      billing_arrears: {
        Row: {
          amount_due_cents: number
          amount_paid_cents: number
          attempt_count: number
          billing_type: string
          created_at: string
          currency: string
          decline_code: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          member_id: string
          next_retry_at: string | null
          paid_at: string | null
          period_end: string
          period_start: string
          reopened_at: string | null
          reopened_reason: string | null
          resolution_reason: string | null
          resolved_at: string | null
          resolved_by_email: string | null
          status: string
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_due_cents?: number
          amount_paid_cents?: number
          attempt_count?: number
          billing_type?: string
          created_at?: string
          currency?: string
          decline_code?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          member_id: string
          next_retry_at?: string | null
          paid_at?: string | null
          period_end: string
          period_start: string
          reopened_at?: string | null
          reopened_reason?: string | null
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by_email?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_due_cents?: number
          amount_paid_cents?: number
          attempt_count?: number
          billing_type?: string
          created_at?: string
          currency?: string
          decline_code?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          member_id?: string
          next_retry_at?: string | null
          paid_at?: string | null
          period_end?: string
          period_start?: string
          reopened_at?: string | null
          reopened_reason?: string | null
          resolution_reason?: string | null
          resolved_at?: string | null
          resolved_by_email?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_arrears_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_arrears_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_arrears_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_outreach_logs: {
        Row: {
          arrears_id: string | null
          channel: string
          created_at: string
          created_by: string | null
          created_by_email: string | null
          follow_up_at: string | null
          id: string
          member_id: string
          months_behind_at_contact: number | null
          note: string | null
          outcome: string
          outstanding_at_contact_cents: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrears_id?: string | null
          channel: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          follow_up_at?: string | null
          id?: string
          member_id: string
          months_behind_at_contact?: number | null
          note?: string | null
          outcome: string
          outstanding_at_contact_cents?: number | null
          updated_at?: string
        }
        Update: {
          arrears_id?: string | null
          channel?: string
          created_at?: string
          created_by?: string | null
          created_by_email?: string | null
          follow_up_at?: string | null
          id?: string
          member_id?: string
          months_behind_at_contact?: number | null
          note?: string | null
          outcome?: string
          outstanding_at_contact_cents?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "billing_outreach_logs_arrears_id_fkey"
            columns: ["arrears_id"]
            isOneToOne: false
            referencedRelation: "billing_arrears"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_outreach_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_outreach_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_outreach_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_reconciliation_items: {
        Row: {
          action: string
          after_state: Json | null
          before_state: Json | null
          created_at: string
          details: NonNullable<Json>
          id: string
          kind: string
          member_id: string | null
          message: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          run_id: string
          stripe_invoice_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind: string
          member_id?: string | null
          message: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id: string
          stripe_invoice_id?: string | null
        }
        Update: {
          action?: string
          after_state?: Json | null
          before_state?: Json | null
          created_at?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          member_id?: string | null
          message?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          run_id?: string
          stripe_invoice_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "billing_reconciliation_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_reconciliation_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_reconciliation_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billing_reconciliation_items_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "billing_reconciliation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_reconciliation_runs: {
        Row: {
          error: string | null
          finished_at: string | null
          id: string
          started_at: string
          status: string
          summary: NonNullable<Json>
          trigger: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          error?: string | null
          finished_at?: string | null
          id?: string
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          trigger: string
          triggered_by?: string | null
        }
        Update: {
          error?: string | null
          finished_at?: string | null
          id?: string
          started_at?: string
          status?: string
          summary?: NonNullable<Json>
          trigger?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      blocked_persons: {
        Row: {
          blocked_at: string
          blocked_by: string | null
          email: string
          full_name: string | null
          id: string
          member_id: string | null
          notes: string | null
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          blocked_by?: string | null
          email: string
          full_name?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          reason?: string | null
        }
        Update: {
          blocked_at?: string
          blocked_by?: string | null
          email?: string
          full_name?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blocked_persons_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_persons_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blocked_persons_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      body_roller_email_opens: {
        Row: {
          email: string
          first_opened_at: string
          id: string
          kind: string
          last_opened_at: string
          open_count: number
        }
        ComputedFields: never
        Insert: {
          email: string
          first_opened_at?: string
          id?: string
          kind: string
          last_opened_at?: string
          open_count?: number
        }
        Update: {
          email?: string
          first_opened_at?: string
          id?: string
          kind?: string
          last_opened_at?: string
          open_count?: number
        }
        Relationships: []
      }
      body_roller_presale_clicks: {
        Row: {
          clicked_at: string
          email: string
          id: string
          kind: string
          target: string | null
        }
        ComputedFields: never
        Insert: {
          clicked_at?: string
          email: string
          id?: string
          kind: string
          target?: string | null
        }
        Update: {
          clicked_at?: string
          email?: string
          id?: string
          kind?: string
          target?: string | null
        }
        Relationships: []
      }
      body_roller_presale_purchases: {
        Row: {
          created_at: string
          customer_email: string
          customer_name: string | null
          duration_minutes: number
          expires_at: string | null
          fee_cents: number
          id: string
          label: string
          member_id: string | null
          option_key: string
          paid_at: string | null
          sessions_total: number
          sessions_used: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          subtotal_cents: number
          tax_cents: number
          total_cents: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_email: string
          customer_name?: string | null
          duration_minutes: number
          expires_at?: string | null
          fee_cents?: number
          id?: string
          label: string
          member_id?: string | null
          option_key: string
          paid_at?: string | null
          sessions_total: number
          sessions_used?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subtotal_cents: number
          tax_cents?: number
          total_cents: number
          user_id: string
        }
        Update: {
          created_at?: string
          customer_email?: string
          customer_name?: string | null
          duration_minutes?: number
          expires_at?: string | null
          fee_cents?: number
          id?: string
          label?: string
          member_id?: string | null
          option_key?: string
          paid_at?: string | null
          sessions_total?: number
          sessions_used?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          subtotal_cents?: number
          tax_cents?: number
          total_cents?: number
          user_id?: string
        }
        Relationships: []
      }
      body_roller_presale_settings: {
        Row: {
          booking_open: boolean
          ends_at: string
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_open?: boolean
          ends_at: string
          id?: number
          updated_at?: string
        }
        Update: {
          booking_open?: boolean
          ends_at?: string
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      body_roller_scheduled_sends: {
        Row: {
          created_at: string
          created_by: string | null
          error: string | null
          extra_emails: string[]
          id: string
          kind: string
          result: Json | null
          send_at: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          extra_emails?: string[]
          id?: string
          kind: string
          result?: Json | null
          send_at: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          error?: string | null
          extra_emails?: string[]
          id?: string
          kind?: string
          result?: Json | null
          send_at?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: []
      }
      cafe_credit_ledger: {
        Row: {
          amount_cents: number
          cafe_order_id: string | null
          created_at: string
          created_by: string | null
          expires_at: string | null
          expires_grant_id: string | null
          id: string
          item_quantity: number
          kind: string
          member_id: string
          menu_item_id: string | null
          menu_item_name: string | null
          reason: string | null
          stripe_payment_intent_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          cafe_order_id?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          expires_grant_id?: string | null
          id?: string
          item_quantity?: number
          kind: string
          member_id: string
          menu_item_id?: string | null
          menu_item_name?: string | null
          reason?: string | null
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount_cents?: number
          cafe_order_id?: string | null
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          expires_grant_id?: string | null
          id?: string
          item_quantity?: number
          kind?: string
          member_id?: string
          menu_item_id?: string | null
          menu_item_name?: string | null
          reason?: string | null
          stripe_payment_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cafe_credit_ledger_cafe_order_id_fkey"
            columns: ["cafe_order_id"]
            isOneToOne: false
            referencedRelation: "cafe_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_credit_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_credit_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_credit_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_credit_ledger_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_marketing_settings: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      cafe_menu_addons: {
        Row: {
          category_id: string | null
          created_at: string | null
          created_by: string | null
          display_order: number | null
          group_name: string
          id: string
          is_active: boolean | null
          is_required: boolean
          name: string
          price: number
          selection_type: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          display_order?: number | null
          group_name?: string
          id?: string
          is_active?: boolean | null
          is_required?: boolean
          name: string
          price: number
          selection_type?: string
        }
        Update: {
          category_id?: string | null
          created_at?: string | null
          created_by?: string | null
          display_order?: number | null
          group_name?: string
          id?: string
          is_active?: boolean | null
          is_required?: boolean
          name?: string
          price?: number
          selection_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_menu_addons_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_menu_categories: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          has_addons: boolean | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          section: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          has_addons?: boolean | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          section?: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          has_addons?: boolean | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          section?: string
        }
        Relationships: []
      }
      cafe_menu_items: {
        Row: {
          brand_name: string | null
          calories: number | null
          category_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          dietary_tags: string[] | null
          display_order: number | null
          flavor: string | null
          id: string
          image_url: string | null
          image_urls: string[]
          is_active: boolean
          is_seasonal: boolean
          item_name: string | null
          price: number
          protein_flavor: string | null
          seasonal_label: string | null
          size: string | null
          stock_quantity: number | null
        }
        ComputedFields: never
        Insert: {
          brand_name?: string | null
          calories?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          display_order?: number | null
          flavor?: string | null
          id?: string
          image_url?: string | null
          image_urls?: string[]
          is_active?: boolean
          is_seasonal?: boolean
          item_name?: string | null
          price: number
          protein_flavor?: string | null
          seasonal_label?: string | null
          size?: string | null
          stock_quantity?: number | null
        }
        Update: {
          brand_name?: string | null
          calories?: number | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          dietary_tags?: string[] | null
          display_order?: number | null
          flavor?: string | null
          id?: string
          image_url?: string | null
          image_urls?: string[]
          is_active?: boolean
          is_seasonal?: boolean
          item_name?: string | null
          price?: number
          protein_flavor?: string | null
          seasonal_label?: string | null
          size?: string | null
          stock_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cafe_menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_ordering_settings: {
        Row: {
          id: boolean
          online_ordering_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          online_ordering_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: boolean
          online_ordering_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      cafe_orders: {
        Row: {
          completed_at: string | null
          created_at: string
          delay_notified_at: string | null
          estimated_ready_at: string | null
          id: string
          member_id: string | null
          note: string | null
          order_items: NonNullable<Json>
          payment_intent_id: string | null
          payment_method: string | null
          ready_notified_at: string | null
          status: string
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          delay_notified_at?: string | null
          estimated_ready_at?: string | null
          id?: string
          member_id?: string | null
          note?: string | null
          order_items: NonNullable<Json>
          payment_intent_id?: string | null
          payment_method?: string | null
          ready_notified_at?: string | null
          status?: string
          total_amount: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          delay_notified_at?: string | null
          estimated_ready_at?: string | null
          id?: string
          member_id?: string | null
          note?: string | null
          order_items?: NonNullable<Json>
          payment_intent_id?: string | null
          payment_method?: string | null
          ready_notified_at?: string | null
          status?: string
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cafe_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_prepaid_items: {
        Row: {
          id: string
          member_id: string
          menu_item_id: string
          quantity_remaining: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          member_id: string
          menu_item_id: string
          quantity_remaining?: number
          updated_at?: string
        }
        Update: {
          id?: string
          member_id?: string
          menu_item_id?: string
          quantity_remaining?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_prepaid_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_prepaid_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_prepaid_items_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_prepaid_items_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_reviews: {
        Row: {
          comment: string | null
          created_at: string
          id: string
          is_verified_purchase: boolean
          menu_item_id: string
          moderation_status: string
          order_id: string | null
          owner_flag_cleared_at: string | null
          photo_path: string | null
          rating: number
          reviewer_display_name: string
          reviewer_email: string | null
          reviewer_user_id: string | null
          tags: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          id?: string
          is_verified_purchase?: boolean
          menu_item_id: string
          moderation_status?: string
          order_id?: string | null
          owner_flag_cleared_at?: string | null
          photo_path?: string | null
          rating: number
          reviewer_display_name: string
          reviewer_email?: string | null
          reviewer_user_id?: string | null
          tags?: string[]
          updated_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          id?: string
          is_verified_purchase?: boolean
          menu_item_id?: string
          moderation_status?: string
          order_id?: string | null
          owner_flag_cleared_at?: string | null
          photo_path?: string | null
          rating?: number
          reviewer_display_name?: string
          reviewer_email?: string | null
          reviewer_user_id?: string | null
          tags?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_reviews_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_reviews_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "cafe_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_vouchers: {
        Row: {
          code: string
          created_at: string
          description: string | null
          expires_at: string | null
          granted_by: string | null
          id: string
          item_id: string | null
          max_value_cents: number | null
          member_id: string
          redeemed_at: string | null
          redeemed_order_id: string | null
          source_campaign_id: string | null
          source_goal_type: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          item_id?: string | null
          max_value_cents?: number | null
          member_id: string
          redeemed_at?: string | null
          redeemed_order_id?: string | null
          source_campaign_id?: string | null
          source_goal_type?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          expires_at?: string | null
          granted_by?: string | null
          id?: string
          item_id?: string | null
          max_value_cents?: number | null
          member_id?: string
          redeemed_at?: string | null
          redeemed_order_id?: string | null
          source_campaign_id?: string | null
          source_goal_type?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "cafe_vouchers_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_vouchers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_vouchers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cafe_vouchers_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_piece_versions: {
        Row: {
          picture: string
          piece_id: string
          saved_at: string
          title: string
          version: number
          words: string
        }
        ComputedFields: never
        Insert: {
          picture: string
          piece_id: string
          saved_at?: string
          title: string
          version: number
          words: string
        }
        Update: {
          picture?: string
          piece_id?: string
          saved_at?: string
          title?: string
          version?: number
          words?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_piece_versions_piece_id_fkey"
            columns: ["piece_id"]
            isOneToOne: false
            referencedRelation: "campaign_pieces"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_pieces: {
        Row: {
          approved_at: string | null
          approved_version: number | null
          channel: string
          created_at: string
          day: string | null
          done_at: string | null
          id: string
          picture: string
          plan_id: string
          removed_at: string | null
          result: string | null
          studio_id: string | null
          title: string
          updated_at: string
          version: number
          words: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_version?: number | null
          channel: string
          created_at?: string
          day?: string | null
          done_at?: string | null
          id?: string
          picture?: string
          plan_id: string
          removed_at?: string | null
          result?: string | null
          studio_id?: string | null
          title?: string
          updated_at?: string
          version?: number
          words?: string
        }
        Update: {
          approved_at?: string | null
          approved_version?: number | null
          channel?: string
          created_at?: string
          day?: string | null
          done_at?: string | null
          id?: string
          picture?: string
          plan_id?: string
          removed_at?: string | null
          result?: string | null
          studio_id?: string | null
          title?: string
          updated_at?: string
          version?: number
          words?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_pieces_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "campaign_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_pieces_studio_id_fkey"
            columns: ["studio_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_plans: {
        Row: {
          archived_at: string | null
          audience: string
          brand: string
          brief: string
          created_at: string
          ends_on: string | null
          goal: string
          id: string
          name: string
          paused: boolean
          starts_on: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          audience?: string
          brand?: string
          brief?: string
          created_at?: string
          ends_on?: string | null
          goal?: string
          id?: string
          name: string
          paused?: boolean
          starts_on?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          audience?: string
          brand?: string
          brief?: string
          created_at?: string
          ends_on?: string | null
          goal?: string
          id?: string
          name?: string
          paused?: boolean
          starts_on?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      campaign_sms_links: {
        Row: {
          campaign_id: string
          clicks: number
          code: string
          created_at: string
          email: string | null
          first_clicked_at: string | null
          last_clicked_at: string | null
          phone: string
          url: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clicks?: number
          code?: string
          created_at?: string
          email?: string | null
          first_clicked_at?: string | null
          last_clicked_at?: string | null
          phone: string
          url: string
          user_id?: string | null
        }
        Update: {
          campaign_id?: string
          clicks?: number
          code?: string
          created_at?: string
          email?: string | null
          first_clicked_at?: string | null
          last_clicked_at?: string | null
          phone?: string
          url?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "campaign_sms_links_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "marketing_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      cancellation_notice_templates: {
        Row: {
          body_html: string
          created_at: string
          display_name: string
          id: string
          subject: string
          template_key: string
          updated_at: string
          updated_by_email: string | null
        }
        ComputedFields: never
        Insert: {
          body_html: string
          created_at?: string
          display_name: string
          id?: string
          subject: string
          template_key: string
          updated_at?: string
          updated_by_email?: string | null
        }
        Update: {
          body_html?: string
          created_at?: string
          display_name?: string
          id?: string
          subject?: string
          template_key?: string
          updated_at?: string
          updated_by_email?: string | null
        }
        Relationships: []
      }
      card_expiry_notices: {
        Row: {
          card_last4: string | null
          channel: string
          created_at: string
          days_out: number
          exp_month: number
          exp_year: number
          id: string
          member_id: string
          sent_at: string
          stripe_payment_method_id: string
        }
        ComputedFields: never
        Insert: {
          card_last4?: string | null
          channel: string
          created_at?: string
          days_out: number
          exp_month: number
          exp_year: number
          id?: string
          member_id: string
          sent_at?: string
          stripe_payment_method_id: string
        }
        Update: {
          card_last4?: string | null
          channel?: string
          created_at?: string
          days_out?: number
          exp_month?: number
          exp_year?: number
          id?: string
          member_id?: string
          sent_at?: string
          stripe_payment_method_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_expiry_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_expiry_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_expiry_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      card_link_requests: {
        Row: {
          claimed_at: string | null
          completed_at: string | null
          created_at: string
          email_error: string | null
          email_sent_at: string | null
          id: string
          member_id: string | null
          pass_id: string | null
          payment_method_id: string | null
          purpose: string
          recipient_email: string
          recipient_name: string
          send_at: string
          sms_result: string | null
          stripe_customer_id: string
          token_hash: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          email_error?: string | null
          email_sent_at?: string | null
          id?: string
          member_id?: string | null
          pass_id?: string | null
          payment_method_id?: string | null
          purpose?: string
          recipient_email: string
          recipient_name: string
          send_at: string
          sms_result?: string | null
          stripe_customer_id: string
          token_hash?: string | null
          user_id: string
        }
        Update: {
          claimed_at?: string | null
          completed_at?: string | null
          created_at?: string
          email_error?: string | null
          email_sent_at?: string | null
          id?: string
          member_id?: string | null
          pass_id?: string | null
          payment_method_id?: string | null
          purpose?: string
          recipient_email?: string
          recipient_name?: string
          send_at?: string
          sms_result?: string | null
          stripe_customer_id?: string
          token_hash?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_link_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_link_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_link_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_link_requests_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "card_link_requests_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      card_setup_attempts: {
        Row: {
          application_id: string | null
          card_brand: string | null
          card_last4: string | null
          completed_at: string | null
          created_at: string | null
          decline_code: string | null
          decline_message: string | null
          id: string
          initiated_by: string | null
          member_id: string | null
          metadata: Json | null
          reminder_count: number | null
          reminder_sent_at: string | null
          source: string
          status: string
          stripe_customer_id: string
          stripe_setup_intent: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          card_brand?: string | null
          card_last4?: string | null
          completed_at?: string | null
          created_at?: string | null
          decline_code?: string | null
          decline_message?: string | null
          id?: string
          initiated_by?: string | null
          member_id?: string | null
          metadata?: Json | null
          reminder_count?: number | null
          reminder_sent_at?: string | null
          source: string
          status?: string
          stripe_customer_id: string
          stripe_setup_intent?: string | null
        }
        Update: {
          application_id?: string | null
          card_brand?: string | null
          card_last4?: string | null
          completed_at?: string | null
          created_at?: string | null
          decline_code?: string | null
          decline_message?: string | null
          id?: string
          initiated_by?: string | null
          member_id?: string | null
          metadata?: Json | null
          reminder_count?: number | null
          reminder_sent_at?: string | null
          source?: string
          status?: string
          stripe_customer_id?: string
          stripe_setup_intent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_setup_attempts_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_setup_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_setup_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_setup_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      card_sync_failures: {
        Row: {
          created_at: string | null
          error_message: string | null
          id: string
          member_id: string | null
          resolved_at: string | null
          retry_count: number | null
          stripe_customer_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          error_message?: string | null
          id?: string
          member_id?: string | null
          resolved_at?: string | null
          retry_count?: number | null
          stripe_customer_id?: string | null
        }
        Update: {
          created_at?: string | null
          error_message?: string | null
          id?: string
          member_id?: string | null
          resolved_at?: string | null
          retry_count?: number | null
          stripe_customer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "card_sync_failures_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_sync_failures_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "card_sync_failures_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      check_ins: {
        Row: {
          checked_in_at: string
          checked_in_by: string | null
          checked_out_at: string | null
          created_at: string | null
          id: string
          member_id: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string
          checked_in_by?: string | null
          checked_out_at?: string | null
          created_at?: string | null
          id?: string
          member_id: string
          notes?: string | null
        }
        Update: {
          checked_in_at?: string
          checked_in_by?: string | null
          checked_out_at?: string | null
          created_at?: string | null
          id?: string
          member_id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "check_ins_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_outreach_journeys: {
        Row: {
          attempts: number
          category: string
          completed_after_outreach: boolean
          completed_at: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          item_id: string | null
          item_key: string
          item_kind: string | null
          item_name: string | null
          last_attempt_at: string
          payment_intent_id: string | null
          source_id: string | null
          source_table: string
          started_at: string
          state: string
          suppress_reason: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          category: string
          completed_after_outreach?: boolean
          completed_at?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          item_id?: string | null
          item_key: string
          item_kind?: string | null
          item_name?: string | null
          last_attempt_at?: string
          payment_intent_id?: string | null
          source_id?: string | null
          source_table: string
          started_at?: string
          state?: string
          suppress_reason?: string | null
          user_id?: string | null
        }
        Update: {
          attempts?: number
          category?: string
          completed_after_outreach?: boolean
          completed_at?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          item_id?: string | null
          item_key?: string
          item_kind?: string | null
          item_name?: string | null
          last_attempt_at?: string
          payment_intent_id?: string | null
          source_id?: string | null
          source_table?: string
          started_at?: string
          state?: string
          suppress_reason?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      checkout_outreach_sends: {
        Row: {
          created_at: string
          due_at: string
          id: string
          journey_id: string
          processed_at: string | null
          provider_message_id: string | null
          sent_at: string | null
          skip_reason: string | null
          status: string
          step: number
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at: string
          id?: string
          journey_id: string
          processed_at?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          skip_reason?: string | null
          status?: string
          step: number
          subject?: string | null
        }
        Update: {
          created_at?: string
          due_at?: string
          id?: string
          journey_id?: string
          processed_at?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          skip_reason?: string | null
          status?: string
          step?: number
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "checkout_outreach_sends_journey_id_fkey"
            columns: ["journey_id"]
            isOneToOne: false
            referencedRelation: "checkout_outreach_journeys"
            referencedColumns: ["id"]
          },
        ]
      }
      checkout_outreach_templates: {
        Row: {
          category: string
          created_at: string
          enabled: boolean
          id: string
          image_url: string | null
          label: string | null
          override_id: string | null
          override_kind: string | null
          step1_body: string
          step1_button: string
          step1_subject: string
          step2_body: string
          step2_button: string
          step2_subject: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          enabled?: boolean
          id?: string
          image_url?: string | null
          label?: string | null
          override_id?: string | null
          override_kind?: string | null
          step1_body?: string
          step1_button?: string
          step1_subject?: string
          step2_body?: string
          step2_button?: string
          step2_subject?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          category?: string
          created_at?: string
          enabled?: boolean
          id?: string
          image_url?: string | null
          label?: string | null
          override_id?: string | null
          override_kind?: string | null
          step1_body?: string
          step1_button?: string
          step1_subject?: string
          step2_body?: string
          step2_button?: string
          step2_subject?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      class_bookings: {
        Row: {
          amount_paid: number | null
          booked_at: string
          cancellation_reason: string | null
          cancelled_at: string | null
          checked_in_at: string | null
          created_at: string
          credits_used: number | null
          guest_credit_id: string | null
          id: string
          is_admin_hold: boolean
          member_credit_id: string | null
          member_id: string | null
          pass_id: string | null
          payment_method: string | null
          pending_import_id: string | null
          session_id: string
          status: Database["public"]["Enums"]["booking_status"]
          updated_at: string
          user_id: string | null
          walk_in_email: string | null
          walk_in_name: string | null
          walk_in_phone: string | null
        }
        ComputedFields: never
        Insert: {
          amount_paid?: number | null
          booked_at?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          created_at?: string
          credits_used?: number | null
          guest_credit_id?: string | null
          id?: string
          is_admin_hold?: boolean
          member_credit_id?: string | null
          member_id?: string | null
          pass_id?: string | null
          payment_method?: string | null
          pending_import_id?: string | null
          session_id: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          user_id?: string | null
          walk_in_email?: string | null
          walk_in_name?: string | null
          walk_in_phone?: string | null
        }
        Update: {
          amount_paid?: number | null
          booked_at?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          created_at?: string
          credits_used?: number | null
          guest_credit_id?: string | null
          id?: string
          is_admin_hold?: boolean
          member_credit_id?: string | null
          member_id?: string | null
          pass_id?: string | null
          payment_method?: string | null
          pending_import_id?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["booking_status"]
          updated_at?: string
          user_id?: string | null
          walk_in_email?: string | null
          walk_in_name?: string | null
          walk_in_phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_bookings_member_credit_id_fkey"
            columns: ["member_credit_id"]
            isOneToOne: false
            referencedRelation: "member_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_pending_import_id_fkey"
            columns: ["pending_import_id"]
            isOneToOne: false
            referencedRelation: "pending_non_member_imports"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_credits: {
        Row: {
          created_at: string
          credits_remaining: number
          credits_total: number
          expires_at: string
          id: string
          member_id: string
          month_year: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits_remaining?: number
          credits_total?: number
          expires_at: string
          id?: string
          member_id: string
          month_year: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits_remaining?: number
          credits_total?: number
          expires_at?: string
          id?: string
          member_id?: string
          month_year?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      class_passes: {
        Row: {
          category: Database["public"]["Enums"]["class_category"]
          classes_remaining: number
          classes_total: number
          created_at: string
          day_pass_id: string | null
          expires_at: string
          gift_buyer_email: string | null
          gift_buyer_name: string | null
          gift_buyer_user_id: string | null
          gift_recipient_email: string | null
          gift_recipient_name: string | null
          gift_verification_status: string | null
          id: string
          is_member_price: boolean
          member_id: string | null
          pass_type: string
          price_paid: number
          promo_code: string | null
          purchased_at: string
          seasonal_offer_key: string | null
          status: Database["public"]["Enums"]["pass_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["class_category"]
          classes_remaining: number
          classes_total: number
          created_at?: string
          day_pass_id?: string | null
          expires_at: string
          gift_buyer_email?: string | null
          gift_buyer_name?: string | null
          gift_buyer_user_id?: string | null
          gift_recipient_email?: string | null
          gift_recipient_name?: string | null
          gift_verification_status?: string | null
          id?: string
          is_member_price?: boolean
          member_id?: string | null
          pass_type: string
          price_paid: number
          promo_code?: string | null
          purchased_at?: string
          seasonal_offer_key?: string | null
          status?: Database["public"]["Enums"]["pass_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          category?: Database["public"]["Enums"]["class_category"]
          classes_remaining?: number
          classes_total?: number
          created_at?: string
          day_pass_id?: string | null
          expires_at?: string
          gift_buyer_email?: string | null
          gift_buyer_name?: string | null
          gift_buyer_user_id?: string | null
          gift_recipient_email?: string | null
          gift_recipient_name?: string | null
          gift_verification_status?: string | null
          id?: string
          is_member_price?: boolean
          member_id?: string | null
          pass_type?: string
          price_paid?: number
          promo_code?: string | null
          purchased_at?: string
          seasonal_offer_key?: string | null
          status?: Database["public"]["Enums"]["pass_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_passes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_passes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_passes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      class_pricing: {
        Row: {
          audience: string
          category: Database["public"]["Enums"]["class_category"]
          classes_included: number
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          label: string
          pass_type: string
          price_cents: number
          stripe_price_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience: string
          category: Database["public"]["Enums"]["class_category"]
          classes_included?: number
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          label: string
          pass_type: string
          price_cents: number
          stripe_price_id: string
          updated_at?: string
        }
        Update: {
          audience?: string
          category?: Database["public"]["Enums"]["class_category"]
          classes_included?: number
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          label?: string
          pass_type?: string
          price_cents?: number
          stripe_price_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      class_reviews: {
        Row: {
          booking_id: string
          class_type_id: string
          created_at: string
          id: string
          is_visible: boolean
          rating: number
          review_text: string | null
          session_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id: string
          class_type_id: string
          created_at?: string
          id?: string
          is_visible?: boolean
          rating: number
          review_text?: string | null
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          booking_id?: string
          class_type_id?: string
          created_at?: string
          id?: string
          is_visible?: boolean
          rating?: number
          review_text?: string | null
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_reviews_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "class_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_reviews_class_type_id_fkey"
            columns: ["class_type_id"]
            isOneToOne: false
            referencedRelation: "class_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_reviews_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_schedules: {
        Row: {
          class_type_id: string
          created_at: string
          day_of_week: number
          effective_from: string | null
          effective_until: string | null
          end_time: string
          id: string
          instructor_id: string | null
          is_active: boolean
          is_invite_only: boolean
          is_one_time: boolean
          max_capacity: number | null
          room: string | null
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          class_type_id: string
          created_at?: string
          day_of_week: number
          effective_from?: string | null
          effective_until?: string | null
          end_time: string
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          is_invite_only?: boolean
          is_one_time?: boolean
          max_capacity?: number | null
          room?: string | null
          start_time: string
          updated_at?: string
        }
        Update: {
          class_type_id?: string
          created_at?: string
          day_of_week?: number
          effective_from?: string | null
          effective_until?: string | null
          end_time?: string
          id?: string
          instructor_id?: string | null
          is_active?: boolean
          is_invite_only?: boolean
          is_one_time?: boolean
          max_capacity?: number | null
          room?: string | null
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_schedules_class_type_id_fkey"
            columns: ["class_type_id"]
            isOneToOne: false
            referencedRelation: "class_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedules_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedules_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_schedules_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      class_sessions: {
        Row: {
          cancellation_reason: string | null
          class_type_id: string
          created_at: string
          current_enrollment: number
          end_time: string
          fundraiser_beneficiary: string | null
          id: string
          instructor_id: string | null
          instructor_overridden: boolean
          is_cancelled: boolean
          is_fundraiser: boolean
          is_hidden: boolean
          is_invite_only: boolean
          max_capacity: number
          override_price_cents: number | null
          room: string | null
          schedule_id: string | null
          session_date: string
          session_notes: string | null
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          class_type_id: string
          created_at?: string
          current_enrollment?: number
          end_time: string
          fundraiser_beneficiary?: string | null
          id?: string
          instructor_id?: string | null
          instructor_overridden?: boolean
          is_cancelled?: boolean
          is_fundraiser?: boolean
          is_hidden?: boolean
          is_invite_only?: boolean
          max_capacity: number
          override_price_cents?: number | null
          room?: string | null
          schedule_id?: string | null
          session_date: string
          session_notes?: string | null
          start_time: string
          updated_at?: string
        }
        Update: {
          cancellation_reason?: string | null
          class_type_id?: string
          created_at?: string
          current_enrollment?: number
          end_time?: string
          fundraiser_beneficiary?: string | null
          id?: string
          instructor_id?: string | null
          instructor_overridden?: boolean
          is_cancelled?: boolean
          is_fundraiser?: boolean
          is_hidden?: boolean
          is_invite_only?: boolean
          max_capacity?: number
          override_price_cents?: number | null
          room?: string | null
          schedule_id?: string | null
          session_date?: string
          session_notes?: string | null
          start_time?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_sessions_class_type_id_fkey"
            columns: ["class_type_id"]
            isOneToOne: false
            referencedRelation: "class_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_sessions_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "class_schedules"
            referencedColumns: ["id"]
          },
        ]
      }
      class_types: {
        Row: {
          category: Database["public"]["Enums"]["class_category"]
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          image_url: string | null
          is_active: boolean
          is_heated: boolean
          is_signature: boolean
          max_capacity: number
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: Database["public"]["Enums"]["class_category"]
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_heated?: boolean
          is_signature?: boolean
          max_capacity?: number
          name: string
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["class_category"]
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          image_url?: string | null
          is_active?: boolean
          is_heated?: boolean
          is_signature?: boolean
          max_capacity?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      class_waitlist: {
        Row: {
          claim_expires_at: string | null
          claimed_at: string | null
          created_at: string
          credits_used: number
          hold_refunded: boolean
          id: string
          member_credit_id: string | null
          notified_at: string | null
          pass_id: string | null
          payment_method: string | null
          position: number
          refunded_at: string | null
          session_id: string
          status: Database["public"]["Enums"]["waitlist_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          claim_expires_at?: string | null
          claimed_at?: string | null
          created_at?: string
          credits_used?: number
          hold_refunded?: boolean
          id?: string
          member_credit_id?: string | null
          notified_at?: string | null
          pass_id?: string | null
          payment_method?: string | null
          position: number
          refunded_at?: string | null
          session_id: string
          status?: Database["public"]["Enums"]["waitlist_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          claim_expires_at?: string | null
          claimed_at?: string | null
          created_at?: string
          credits_used?: number
          hold_refunded?: boolean
          id?: string
          member_credit_id?: string | null
          notified_at?: string | null
          pass_id?: string | null
          payment_method?: string | null
          position?: number
          refunded_at?: string | null
          session_id?: string
          status?: Database["public"]["Enums"]["waitlist_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_waitlist_member_credit_id_fkey"
            columns: ["member_credit_id"]
            isOneToOne: false
            referencedRelation: "member_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_waitlist_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "class_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_waitlist_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      class_waitlist_card_attempts: {
        Row: {
          amount_cents: number
          booking_id: string | null
          created_at: string
          error: string | null
          id: string
          lease_token: string | null
          lease_until: string | null
          payment_intent_id: string | null
          refund_id: string | null
          session_id: string
          staff_id: string
          state: string
          updated_at: string
          user_id: string
          waitlist_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          booking_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          payment_intent_id?: string | null
          refund_id?: string | null
          session_id: string
          staff_id: string
          state?: string
          updated_at?: string
          user_id: string
          waitlist_id: string
        }
        Update: {
          amount_cents?: number
          booking_id?: string | null
          created_at?: string
          error?: string | null
          id?: string
          lease_token?: string | null
          lease_until?: string | null
          payment_intent_id?: string | null
          refund_id?: string | null
          session_id?: string
          staff_id?: string
          state?: string
          updated_at?: string
          user_id?: string
          waitlist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "class_waitlist_card_attempts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "booking_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_waitlist_card_attempts_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "class_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_waitlist_card_attempts_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_waitlist_card_attempts_waitlist_id_fkey"
            columns: ["waitlist_id"]
            isOneToOne: false
            referencedRelation: "class_waitlist"
            referencedColumns: ["id"]
          },
        ]
      }
      credit_adjustments: {
        Row: {
          adjusted_by: string | null
          adjustment_type: string
          amount: number
          created_at: string
          credit_type: string
          id: string
          member_credit_id: string | null
          member_id: string
          new_balance: number
          previous_balance: number
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          adjusted_by?: string | null
          adjustment_type: string
          amount: number
          created_at?: string
          credit_type: string
          id?: string
          member_credit_id?: string | null
          member_id: string
          new_balance: number
          previous_balance: number
          reason?: string | null
        }
        Update: {
          adjusted_by?: string | null
          adjustment_type?: string
          amount?: number
          created_at?: string
          credit_type?: string
          id?: string
          member_credit_id?: string | null
          member_id?: string
          new_balance?: number
          previous_balance?: number
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "credit_adjustments_member_credit_id_fkey"
            columns: ["member_credit_id"]
            isOneToOne: false
            referencedRelation: "member_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_adjustments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_adjustments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_adjustments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      email_audit_log: {
        Row: {
          application_id: string | null
          created_at: string | null
          custom_content: string | null
          email_type: string
          error_message: string | null
          id: string
          member_id: string | null
          provider_message_id: string | null
          recipient_email: string
          recipient_name: string | null
          sent_at: string | null
          status: string
          subject: string | null
          template_data: Json | null
          trigger_source: string
          triggered_by: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          created_at?: string | null
          custom_content?: string | null
          email_type: string
          error_message?: string | null
          id?: string
          member_id?: string | null
          provider_message_id?: string | null
          recipient_email: string
          recipient_name?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_data?: Json | null
          trigger_source?: string
          triggered_by?: string | null
        }
        Update: {
          application_id?: string | null
          created_at?: string | null
          custom_content?: string | null
          email_type?: string
          error_message?: string | null
          id?: string
          member_id?: string | null
          provider_message_id?: string | null
          recipient_email?: string
          recipient_name?: string | null
          sent_at?: string | null
          status?: string
          subject?: string | null
          template_data?: Json | null
          trigger_source?: string
          triggered_by?: string | null
        }
        Relationships: []
      }
      email_campaign_recipients: {
        Row: {
          campaign_id: string
          created_at: string
          email: string
          id: string
          recipient_name: string | null
          recipient_type: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          email: string
          id?: string
          recipient_name?: string | null
          recipient_type: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          campaign_id?: string
          created_at?: string
          email?: string
          id?: string
          recipient_name?: string | null
          recipient_type?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "email_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      email_campaigns: {
        Row: {
          audience_filter: Json | null
          body_html: string
          campaign_name: string
          campaign_type: string
          created_at: string
          created_by: string | null
          goal_metadata: Json | null
          goal_type: string | null
          id: string
          sent_at: string | null
          sent_count: number | null
          subject: string
          template_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience_filter?: Json | null
          body_html: string
          campaign_name: string
          campaign_type: string
          created_at?: string
          created_by?: string | null
          goal_metadata?: Json | null
          goal_type?: string | null
          id?: string
          sent_at?: string | null
          sent_count?: number | null
          subject: string
          template_id?: string | null
        }
        Update: {
          audience_filter?: Json | null
          body_html?: string
          campaign_name?: string
          campaign_type?: string
          created_at?: string
          created_by?: string | null
          goal_metadata?: Json | null
          goal_type?: string | null
          id?: string
          sent_at?: string | null
          sent_count?: number | null
          subject?: string
          template_id?: string | null
        }
        Relationships: []
      }
      email_conversations: {
        Row: {
          acknowledged_at: string | null
          acknowledged_by: string | null
          acknowledged_by_name: string | null
          category: string
          created_at: string
          id: string
          last_message_at: string | null
          status: Database["public"]["Enums"]["conversation_status"]
          subject: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_by_name?: string | null
          category?: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          subject: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acknowledged_at?: string | null
          acknowledged_by?: string | null
          acknowledged_by_name?: string | null
          category?: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          status?: Database["public"]["Enums"]["conversation_status"]
          subject?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_messages: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          is_read: boolean
          message_body: string
          resend_message_id: string | null
          sender_email: string
          sender_name: string | null
          sender_type: Database["public"]["Enums"]["message_sender_type"]
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          message_body: string
          resend_message_id?: string | null
          sender_email: string
          sender_name?: string | null
          sender_type: Database["public"]["Enums"]["message_sender_type"]
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          message_body?: string
          resend_message_id?: string | null
          sender_email?: string
          sender_name?: string | null
          sender_type?: Database["public"]["Enums"]["message_sender_type"]
        }
        Relationships: [
          {
            foreignKeyName: "email_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "email_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      email_templates: {
        Row: {
          body_html: string
          category: string
          created_at: string
          created_by: string | null
          id: string
          is_system: boolean | null
          merge_fields: string[] | null
          name: string
          subject: string
        }
        ComputedFields: never
        Insert: {
          body_html: string
          category: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_system?: boolean | null
          merge_fields?: string[] | null
          name: string
          subject: string
        }
        Update: {
          body_html?: string
          category?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_system?: boolean | null
          merge_fields?: string[] | null
          name?: string
          subject?: string
        }
        Relationships: []
      }
      equipment: {
        Row: {
          category: string
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          image_url: string | null
          is_active: boolean | null
          name: string
          technogym_exercise_id: string | null
          technogym_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name: string
          technogym_exercise_id?: string | null
          technogym_id?: string | null
          updated_at?: string | null
        }
        Update: {
          category?: string
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          name?: string
          technogym_exercise_id?: string | null
          technogym_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      event_budget_items: {
        Row: {
          actual_cents: number | null
          category: string
          created_at: string
          estimated_cents: number
          financial_id: string
          id: string
          label: string
          notes: string | null
          sort_order: number
          vendor: string | null
        }
        ComputedFields: never
        Insert: {
          actual_cents?: number | null
          category?: string
          created_at?: string
          estimated_cents?: number
          financial_id: string
          id?: string
          label?: string
          notes?: string | null
          sort_order?: number
          vendor?: string | null
        }
        Update: {
          actual_cents?: number | null
          category?: string
          created_at?: string
          estimated_cents?: number
          financial_id?: string
          id?: string
          label?: string
          notes?: string | null
          sort_order?: number
          vendor?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_budget_items_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_budget_items_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
        ]
      }
      event_checkout_reminder_settings: {
        Row: {
          delay_minutes: number
          enabled: boolean
          id: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          delay_minutes?: number
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Update: {
          delay_minutes?: number
          enabled?: boolean
          id?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      event_checkout_reminders: {
        Row: {
          created_at: string
          due_at: string
          email: string
          email_sent_at: string | null
          event_id: string
          id: string
          processed_at: string | null
          skip_reason: string | null
          sms_sent_at: string | null
          started_at: string
          status: string
          ticket_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due_at: string
          email: string
          email_sent_at?: string | null
          event_id: string
          id?: string
          processed_at?: string | null
          skip_reason?: string | null
          sms_sent_at?: string | null
          started_at?: string
          status?: string
          ticket_id?: string | null
        }
        Update: {
          created_at?: string
          due_at?: string
          email?: string
          email_sent_at?: string | null
          event_id?: string
          id?: string
          processed_at?: string | null
          skip_reason?: string | null
          sms_sent_at?: string | null
          started_at?: string
          status?: string
          ticket_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_checkout_reminders_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_checkout_reminders_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "event_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      event_documents: {
        Row: {
          accepted_at: string | null
          access_token: string
          body: string | null
          created_at: string
          created_by: string | null
          financial_id: string
          id: string
          invoice_id: string | null
          kind: string
          sent_at: string | null
          signature_ip: string | null
          signature_text: string | null
          signed_at: string | null
          signer_email: string | null
          signer_name: string | null
          status: string
          template_slug: string | null
          terms_approved: boolean
          terms_approved_at: string | null
          terms_approved_by: string | null
          terms_body: string | null
          title: string
          updated_at: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          access_token?: string
          body?: string | null
          created_at?: string
          created_by?: string | null
          financial_id: string
          id?: string
          invoice_id?: string | null
          kind: string
          sent_at?: string | null
          signature_ip?: string | null
          signature_text?: string | null
          signed_at?: string | null
          signer_email?: string | null
          signer_name?: string | null
          status?: string
          template_slug?: string | null
          terms_approved?: boolean
          terms_approved_at?: string | null
          terms_approved_by?: string | null
          terms_body?: string | null
          title?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          accepted_at?: string | null
          access_token?: string
          body?: string | null
          created_at?: string
          created_by?: string | null
          financial_id?: string
          id?: string
          invoice_id?: string | null
          kind?: string
          sent_at?: string | null
          signature_ip?: string | null
          signature_text?: string | null
          signed_at?: string | null
          signer_email?: string | null
          signer_name?: string | null
          status?: string
          template_slug?: string | null
          terms_approved?: boolean
          terms_approved_at?: string | null
          terms_approved_by?: string | null
          terms_body?: string | null
          title?: string
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_documents_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_documents_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_documents_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "event_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      event_financial_activity: {
        Row: {
          actor_id: string | null
          created_at: string
          financial_id: string
          id: string
          kind: string
          message: string
          meta: Json | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          financial_id: string
          id?: string
          kind?: string
          message: string
          meta?: Json | null
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          financial_id?: string
          id?: string
          kind?: string
          message?: string
          meta?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "event_financial_activity_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_financial_activity_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
        ]
      }
      event_financial_communications: {
        Row: {
          created_at: string
          created_by: string | null
          delivered_at: string | null
          document_id: string | null
          error_message: string | null
          financial_id: string
          from_email: string
          from_name: string
          id: string
          invoice_id: string | null
          message: string | null
          opened_at: string | null
          portal_url: string | null
          purpose: string
          reply_to: string | null
          scheduled_for: string | null
          sent_at: string | null
          status: string
          subject: string
          to_email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          document_id?: string | null
          error_message?: string | null
          financial_id: string
          from_email?: string
          from_name?: string
          id?: string
          invoice_id?: string | null
          message?: string | null
          opened_at?: string | null
          portal_url?: string | null
          purpose?: string
          reply_to?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          to_email: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          delivered_at?: string | null
          document_id?: string | null
          error_message?: string | null
          financial_id?: string
          from_email?: string
          from_name?: string
          id?: string
          invoice_id?: string | null
          message?: string | null
          opened_at?: string | null
          portal_url?: string | null
          purpose?: string
          reply_to?: string | null
          scheduled_for?: string | null
          sent_at?: string | null
          status?: string
          subject?: string
          to_email?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_financial_communications_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "event_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_financial_communications_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_financial_communications_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_financial_communications_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "event_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      event_financial_items: {
        Row: {
          classification: string
          client_description: string | null
          client_selectable: boolean
          created_at: string
          financial_id: string
          id: string
          internal_note: string | null
          label: string
          legacy_line_item_id: string | null
          quantity: number
          section: string | null
          selected: boolean
          show_price: boolean
          show_quantity: boolean
          sort_order: number
          taxable: boolean
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          classification?: string
          client_description?: string | null
          client_selectable?: boolean
          created_at?: string
          financial_id: string
          id?: string
          internal_note?: string | null
          label?: string
          legacy_line_item_id?: string | null
          quantity?: number
          section?: string | null
          selected?: boolean
          show_price?: boolean
          show_quantity?: boolean
          sort_order?: number
          taxable?: boolean
          unit_price_cents?: number
        }
        Update: {
          classification?: string
          client_description?: string | null
          client_selectable?: boolean
          created_at?: string
          financial_id?: string
          id?: string
          internal_note?: string | null
          label?: string
          legacy_line_item_id?: string | null
          quantity?: number
          section?: string | null
          selected?: boolean
          show_price?: boolean
          show_quantity?: boolean
          sort_order?: number
          taxable?: boolean
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_financial_items_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_financial_items_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
        ]
      }
      event_financial_templates: {
        Row: {
          config: NonNullable<Json>
          created_at: string
          description: string | null
          event_kind: string
          id: string
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          event_kind?: string
          id?: string
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          config?: NonNullable<Json>
          created_at?: string
          description?: string | null
          event_kind?: string
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      event_financials: {
        Row: {
          assigned_staff_id: string | null
          client_email: string | null
          client_intro: string | null
          client_name: string | null
          client_phone: string | null
          confirmed_at: string | null
          created_at: string
          created_by: string | null
          credit_cents: number
          currency: string
          discount_cents: number
          discount_label: string | null
          event_id: string | null
          event_kind: string
          gate_override_at: string | null
          gate_override_by: string | null
          gate_override_reason: string | null
          headcount: number
          hourly_rate_cents: number
          hours: number
          id: string
          internal_notes: string | null
          is_test: boolean
          legacy_source: string | null
          minimum_spend_cents: number
          needs_review: boolean
          package_name: string | null
          package_price_cents: number
          pass_processing_fee: boolean
          per_person_cents: number
          portal_token: string
          portal_viewed_at: string | null
          pricing_mode: string
          private_event_id: string | null
          reminder_offsets: number[]
          reminders_paused: boolean
          requires_contract: boolean
          requires_deposit: boolean
          requires_proposal: boolean
          review_note: string | null
          service_charge_label: string | null
          service_charge_pct: number
          tax_enabled: boolean
          tax_rate: number
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_staff_id?: string | null
          client_email?: string | null
          client_intro?: string | null
          client_name?: string | null
          client_phone?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_cents?: number
          currency?: string
          discount_cents?: number
          discount_label?: string | null
          event_id?: string | null
          event_kind?: string
          gate_override_at?: string | null
          gate_override_by?: string | null
          gate_override_reason?: string | null
          headcount?: number
          hourly_rate_cents?: number
          hours?: number
          id?: string
          internal_notes?: string | null
          is_test?: boolean
          legacy_source?: string | null
          minimum_spend_cents?: number
          needs_review?: boolean
          package_name?: string | null
          package_price_cents?: number
          pass_processing_fee?: boolean
          per_person_cents?: number
          portal_token?: string
          portal_viewed_at?: string | null
          pricing_mode?: string
          private_event_id?: string | null
          reminder_offsets?: number[]
          reminders_paused?: boolean
          requires_contract?: boolean
          requires_deposit?: boolean
          requires_proposal?: boolean
          review_note?: string | null
          service_charge_label?: string | null
          service_charge_pct?: number
          tax_enabled?: boolean
          tax_rate?: number
          title?: string | null
          updated_at?: string
        }
        Update: {
          assigned_staff_id?: string | null
          client_email?: string | null
          client_intro?: string | null
          client_name?: string | null
          client_phone?: string | null
          confirmed_at?: string | null
          created_at?: string
          created_by?: string | null
          credit_cents?: number
          currency?: string
          discount_cents?: number
          discount_label?: string | null
          event_id?: string | null
          event_kind?: string
          gate_override_at?: string | null
          gate_override_by?: string | null
          gate_override_reason?: string | null
          headcount?: number
          hourly_rate_cents?: number
          hours?: number
          id?: string
          internal_notes?: string | null
          is_test?: boolean
          legacy_source?: string | null
          minimum_spend_cents?: number
          needs_review?: boolean
          package_name?: string | null
          package_price_cents?: number
          pass_processing_fee?: boolean
          per_person_cents?: number
          portal_token?: string
          portal_viewed_at?: string | null
          pricing_mode?: string
          private_event_id?: string | null
          reminder_offsets?: number[]
          reminders_paused?: boolean
          requires_contract?: boolean
          requires_deposit?: boolean
          requires_proposal?: boolean
          review_note?: string | null
          service_charge_label?: string | null
          service_charge_pct?: number
          tax_enabled?: boolean
          tax_rate?: number
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_financials_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_financials_private_event_id_fkey"
            columns: ["private_event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_guest_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          event_id: string
          guest_email: string | null
          guest_first_name: string
          guest_last_name: string
          guest_phone: string | null
          id: string
          note: string | null
          requested_by_user_id: string | null
          requester_email: string
          requester_name: string | null
          status: string
          ticket_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          event_id: string
          guest_email?: string | null
          guest_first_name: string
          guest_last_name: string
          guest_phone?: string | null
          id?: string
          note?: string | null
          requested_by_user_id?: string | null
          requester_email: string
          requester_name?: string | null
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          event_id?: string
          guest_email?: string | null
          guest_first_name?: string
          guest_last_name?: string
          guest_phone?: string | null
          id?: string
          note?: string | null
          requested_by_user_id?: string | null
          requester_email?: string
          requester_name?: string | null
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_guest_requests_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_intake_forms: {
        Row: {
          access_token: string
          answers: NonNullable<Json>
          created_at: string
          event_id: string
          files: NonNullable<Json>
          first_opened_at: string | null
          guest_updated_at: string | null
          id: string
          link_sent_at: string | null
          outreach_log: NonNullable<Json>
          print_status: string
          print_status_at: string | null
          reminder_sent_at: string | null
          submitted_at: string | null
          ticket_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_token?: string
          answers?: NonNullable<Json>
          created_at?: string
          event_id: string
          files?: NonNullable<Json>
          first_opened_at?: string | null
          guest_updated_at?: string | null
          id?: string
          link_sent_at?: string | null
          outreach_log?: NonNullable<Json>
          print_status?: string
          print_status_at?: string | null
          reminder_sent_at?: string | null
          submitted_at?: string | null
          ticket_id: string
          updated_at?: string
        }
        Update: {
          access_token?: string
          answers?: NonNullable<Json>
          created_at?: string
          event_id?: string
          files?: NonNullable<Json>
          first_opened_at?: string | null
          guest_updated_at?: string | null
          id?: string
          link_sent_at?: string | null
          outreach_log?: NonNullable<Json>
          print_status?: string
          print_status_at?: string | null
          reminder_sent_at?: string | null
          submitted_at?: string | null
          ticket_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "event_intake_forms_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_intake_forms_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: true
            referencedRelation: "event_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      event_invoices: {
        Row: {
          amount_cents: number
          amount_paid_cents: number
          amount_refunded_cents: number
          assigned_staff_id: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          financial_id: string
          id: string
          invoice_number: string
          invoice_type: string
          issue_date: string | null
          label: string | null
          last_reminder_at: string | null
          legacy_invoice_id: string | null
          notes: string | null
          paid_at: string | null
          pay_token: string
          payment_method: string | null
          reminders_paused: boolean
          scheduled_send_at: string | null
          sent_at: string | null
          sort_order: number
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number
          amount_paid_cents?: number
          amount_refunded_cents?: number
          assigned_staff_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          financial_id: string
          id?: string
          invoice_number?: string
          invoice_type?: string
          issue_date?: string | null
          label?: string | null
          last_reminder_at?: string | null
          legacy_invoice_id?: string | null
          notes?: string | null
          paid_at?: string | null
          pay_token?: string
          payment_method?: string | null
          reminders_paused?: boolean
          scheduled_send_at?: string | null
          sent_at?: string | null
          sort_order?: number
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          viewed_at?: string | null
        }
        Update: {
          amount_cents?: number
          amount_paid_cents?: number
          amount_refunded_cents?: number
          assigned_staff_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          financial_id?: string
          id?: string
          invoice_number?: string
          invoice_type?: string
          issue_date?: string | null
          label?: string | null
          last_reminder_at?: string | null
          legacy_invoice_id?: string | null
          notes?: string | null
          paid_at?: string | null
          pay_token?: string
          payment_method?: string | null
          reminders_paused?: boolean
          scheduled_send_at?: string | null
          sent_at?: string | null
          sort_order?: number
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_invoices_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_invoices_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
        ]
      }
      event_payments: {
        Row: {
          amount_cents: number
          created_at: string
          direction: string
          financial_id: string
          id: string
          invoice_id: string | null
          method: string
          notes: string | null
          occurred_at: string
          recorded_by: string | null
          reference: string | null
          stripe_payment_intent_id: string | null
          stripe_refund_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          direction?: string
          financial_id: string
          id?: string
          invoice_id?: string | null
          method?: string
          notes?: string | null
          occurred_at?: string
          recorded_by?: string | null
          reference?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          direction?: string
          financial_id?: string
          id?: string
          invoice_id?: string | null
          method?: string
          notes?: string | null
          occurred_at?: string
          recorded_by?: string | null
          reference?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_payments_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financial_rollup"
            referencedColumns: ["financial_id"]
          },
          {
            foreignKeyName: "event_payments_financial_id_fkey"
            columns: ["financial_id"]
            isOneToOne: false
            referencedRelation: "event_financials"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "event_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      event_tickets: {
        Row: {
          abandon_reason: string | null
          abandoned_at: string | null
          amount_cents: number
          attendee_email: string | null
          attendee_first_name: string | null
          attendee_last_name: string | null
          attendee_phone: string | null
          buyer_email: string | null
          buyer_first_name: string | null
          buyer_last_name: string | null
          buyer_phone: string | null
          checked_in_at: string | null
          confirmation_email_sent_at: string | null
          created_at: string
          event_id: string
          gifted_by_user_id: string | null
          id: string
          is_gift: boolean
          qr_token: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          ticket_type: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          abandon_reason?: string | null
          abandoned_at?: string | null
          amount_cents: number
          attendee_email?: string | null
          attendee_first_name?: string | null
          attendee_last_name?: string | null
          attendee_phone?: string | null
          buyer_email?: string | null
          buyer_first_name?: string | null
          buyer_last_name?: string | null
          buyer_phone?: string | null
          checked_in_at?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          event_id: string
          gifted_by_user_id?: string | null
          id?: string
          is_gift?: boolean
          qr_token?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          ticket_type: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          abandon_reason?: string | null
          abandoned_at?: string | null
          amount_cents?: number
          attendee_email?: string | null
          attendee_first_name?: string | null
          attendee_last_name?: string | null
          attendee_phone?: string | null
          buyer_email?: string | null
          buyer_first_name?: string | null
          buyer_last_name?: string | null
          buyer_phone?: string | null
          checked_in_at?: string | null
          confirmation_email_sent_at?: string | null
          created_at?: string
          event_id?: string
          gifted_by_user_id?: string | null
          id?: string
          is_gift?: boolean
          qr_token?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          ticket_type?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_tickets_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_votes: {
        Row: {
          created_at: string
          event_slug: string
          id: string
          option_key: string
          updated_at: string
          user_id: string
          voter_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_slug: string
          id?: string
          option_key: string
          updated_at?: string
          user_id: string
          voter_type?: string
        }
        Update: {
          created_at?: string
          event_slug?: string
          id?: string
          option_key?: string
          updated_at?: string
          user_id?: string
          voter_type?: string
        }
        Relationships: []
      }
      event_waitlist: {
        Row: {
          created_at: string
          email: string
          event_id: string
          first_name: string | null
          id: string
          last_name: string | null
          notified_at: string | null
          phone: string | null
          position: number
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          event_id: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          notified_at?: string | null
          phone?: string | null
          position?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          event_id?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          notified_at?: string | null
          phone?: string | null
          position?: number
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "event_waitlist_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          allow_guest_requests: boolean
          cancellation_policy: string | null
          capacity: number
          collection_id: string | null
          created_at: string
          description: string | null
          details: string | null
          duration_minutes: number | null
          early_access_starts_at: string | null
          eligibility: string
          eligible_tiers: string[]
          email_image_position: string | null
          email_image_url: string | null
          email_layout: string | null
          ends_at: string | null
          facilitator: string | null
          general_access_starts_at: string | null
          hide_capacity: boolean
          id: string
          image_alt: string | null
          image_url: string | null
          intake_closes_at: string | null
          intake_max_images: number
          intake_max_links: number
          intake_outreach_approved: boolean
          intake_portal_open: boolean
          is_included: boolean
          is_ritual: boolean
          member_price_cents: number
          member_stripe_price_id: string | null
          members_only: boolean
          mobile_image_url: string | null
          non_member_price_cents: number
          non_member_stripe_price_id: string | null
          round_key: string | null
          round_state: string | null
          rsvp_closes_at: string | null
          series_key: string | null
          signup_closes_at: string | null
          slug: string
          starts_at: string
          status: string
          subtitle: string | null
          title: string
          updated_at: string
          venue: string | null
          visibility: string
          waitlist_enabled: boolean
          what_to_bring: string | null
        }
        ComputedFields: never
        Insert: {
          allow_guest_requests?: boolean
          cancellation_policy?: string | null
          capacity?: number
          collection_id?: string | null
          created_at?: string
          description?: string | null
          details?: string | null
          duration_minutes?: number | null
          early_access_starts_at?: string | null
          eligibility?: string
          eligible_tiers?: string[]
          email_image_position?: string | null
          email_image_url?: string | null
          email_layout?: string | null
          ends_at?: string | null
          facilitator?: string | null
          general_access_starts_at?: string | null
          hide_capacity?: boolean
          id?: string
          image_alt?: string | null
          image_url?: string | null
          intake_closes_at?: string | null
          intake_max_images?: number
          intake_max_links?: number
          intake_outreach_approved?: boolean
          intake_portal_open?: boolean
          is_included?: boolean
          is_ritual?: boolean
          member_price_cents?: number
          member_stripe_price_id?: string | null
          members_only?: boolean
          mobile_image_url?: string | null
          non_member_price_cents?: number
          non_member_stripe_price_id?: string | null
          round_key?: string | null
          round_state?: string | null
          rsvp_closes_at?: string | null
          series_key?: string | null
          signup_closes_at?: string | null
          slug: string
          starts_at: string
          status?: string
          subtitle?: string | null
          title: string
          updated_at?: string
          venue?: string | null
          visibility?: string
          waitlist_enabled?: boolean
          what_to_bring?: string | null
        }
        Update: {
          allow_guest_requests?: boolean
          cancellation_policy?: string | null
          capacity?: number
          collection_id?: string | null
          created_at?: string
          description?: string | null
          details?: string | null
          duration_minutes?: number | null
          early_access_starts_at?: string | null
          eligibility?: string
          eligible_tiers?: string[]
          email_image_position?: string | null
          email_image_url?: string | null
          email_layout?: string | null
          ends_at?: string | null
          facilitator?: string | null
          general_access_starts_at?: string | null
          hide_capacity?: boolean
          id?: string
          image_alt?: string | null
          image_url?: string | null
          intake_closes_at?: string | null
          intake_max_images?: number
          intake_max_links?: number
          intake_outreach_approved?: boolean
          intake_portal_open?: boolean
          is_included?: boolean
          is_ritual?: boolean
          member_price_cents?: number
          member_stripe_price_id?: string | null
          members_only?: boolean
          mobile_image_url?: string | null
          non_member_price_cents?: number
          non_member_stripe_price_id?: string | null
          round_key?: string | null
          round_state?: string | null
          rsvp_closes_at?: string | null
          series_key?: string | null
          signup_closes_at?: string | null
          slug?: string
          starts_at?: string
          status?: string
          subtitle?: string | null
          title?: string
          updated_at?: string
          venue?: string | null
          visibility?: string
          waitlist_enabled?: boolean
          what_to_bring?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "events_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "ritual_collections"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_form_guides: {
        Row: {
          created_at: string
          display_name: string
          guide: NonNullable<Json>
          media_url: string | null
          name_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          guide: NonNullable<Json>
          media_url?: string | null
          name_key: string
        }
        Update: {
          created_at?: string
          display_name?: string
          guide?: NonNullable<Json>
          media_url?: string | null
          name_key?: string
        }
        Relationships: []
      }
      founder_access: {
        Row: {
          created_at: string
          email: string | null
          joined_at: string | null
          last_seen_at: string | null
          name: string | null
          side: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          joined_at?: string | null
          last_seen_at?: string | null
          name?: string | null
          side: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          email?: string | null
          joined_at?: string | null
          last_seen_at?: string | null
          name?: string | null
          side?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      founder_agent_runs: {
        Row: {
          agent: string
          ask: string
          case_id: string | null
          created_at: string
          finished_at: string | null
          id: string
          problem: string | null
          removed_at: string | null
          result: Json | null
          seen_at: string | null
          side: string
          status: string
          taken: number[]
        }
        ComputedFields: never
        Insert: {
          agent: string
          ask: string
          case_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          problem?: string | null
          removed_at?: string | null
          result?: Json | null
          seen_at?: string | null
          side: string
          status?: string
          taken?: number[]
        }
        Update: {
          agent?: string
          ask?: string
          case_id?: string | null
          created_at?: string
          finished_at?: string | null
          id?: string
          problem?: string | null
          removed_at?: string | null
          result?: Json | null
          seen_at?: string | null
          side?: string
          status?: string
          taken?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "founder_agent_runs_agent_fkey"
            columns: ["agent"]
            isOneToOne: false
            referencedRelation: "founder_agents"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "founder_agent_runs_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "founder_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_agents: {
        Row: {
          active: boolean
          department: string
          key: string
          name: string
          owner_only: boolean
          sort_order: number
          sources: string[]
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          department: string
          key: string
          name: string
          owner_only?: boolean
          sort_order?: number
          sources?: string[]
        }
        Update: {
          active?: boolean
          department?: string
          key?: string
          name?: string
          owner_only?: boolean
          sort_order?: number
          sources?: string[]
        }
        Relationships: []
      }
      founder_approvals: {
        Row: {
          case_id: string
          changed: boolean
          decided_at: string
          decision: string
          id: string
          made_item: string | null
          reason: string | null
          version: number
          words: string
        }
        ComputedFields: never
        Insert: {
          case_id: string
          changed?: boolean
          decided_at?: string
          decision: string
          id?: string
          made_item?: string | null
          reason?: string | null
          version: number
          words: string
        }
        Update: {
          case_id?: string
          changed?: boolean
          decided_at?: string
          decision?: string
          id?: string
          made_item?: string | null
          reason?: string | null
          version?: number
          words?: string
        }
        Relationships: [
          {
            foreignKeyName: "founder_approvals_case_id_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "founder_cases"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_calendar_rules: {
        Row: {
          hidden: boolean
          level: string
          life: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          hidden?: boolean
          level?: string
          life: string
          updated_at?: string
        }
        Update: {
          hidden?: boolean
          level?: string
          life?: string
          updated_at?: string
        }
        Relationships: []
      }
      founder_calendar_tick: {
        Row: {
          at: string
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          at?: string
          singleton?: boolean
        }
        Update: {
          at?: string
          singleton?: boolean
        }
        Relationships: []
      }
      founder_cases: {
        Row: {
          agent: string
          checked_at: string
          created_at: string
          evidence: NonNullable<Json>
          finder: string
          id: string
          if_silent: string | null
          key: string
          later_until: string | null
          measure: Json | null
          on_yes: NonNullable<Json>
          options: NonNullable<Json>
          proposal: string
          rank: number
          result: string | null
          state: string
          summary: string
          title: string
          unknowns: string[]
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          agent: string
          checked_at?: string
          created_at?: string
          evidence?: NonNullable<Json>
          finder: string
          id?: string
          if_silent?: string | null
          key: string
          later_until?: string | null
          measure?: Json | null
          on_yes?: NonNullable<Json>
          options?: NonNullable<Json>
          proposal?: string
          rank?: number
          result?: string | null
          state?: string
          summary: string
          title: string
          unknowns?: string[]
          updated_at?: string
          version?: number
        }
        Update: {
          agent?: string
          checked_at?: string
          created_at?: string
          evidence?: NonNullable<Json>
          finder?: string
          id?: string
          if_silent?: string | null
          key?: string
          later_until?: string | null
          measure?: Json | null
          on_yes?: NonNullable<Json>
          options?: NonNullable<Json>
          proposal?: string
          rank?: number
          result?: string | null
          state?: string
          summary?: string
          title?: string
          unknowns?: string[]
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "founder_cases_agent_fkey"
            columns: ["agent"]
            isOneToOne: false
            referencedRelation: "founder_agents"
            referencedColumns: ["key"]
          },
        ]
      }
      founder_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          created_at: string
          delivery: string
          email: string
          expires_at: string
          id: string
          name: string
          opened_at: string | null
          revoked_at: string | null
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          delivery?: string
          email: string
          expires_at?: string
          id?: string
          name: string
          opened_at?: string | null
          revoked_at?: string | null
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          created_at?: string
          delivery?: string
          email?: string
          expires_at?: string
          id?: string
          name?: string
          opened_at?: string | null
          revoked_at?: string | null
          token_hash?: string
        }
        Relationships: []
      }
      founder_log: {
        Row: {
          about: string
          about_id: string
          at: string
          detail: NonNullable<Json>
          id: number
          side: string | null
          what: string
        }
        ComputedFields: never
        Insert: {
          about: string
          about_id: string
          at?: string
          detail?: NonNullable<Json>
          id?: never
          side?: string | null
          what: string
        }
        Update: {
          about?: string
          about_id?: string
          at?: string
          detail?: NonNullable<Json>
          id?: never
          side?: string | null
          what?: string
        }
        Relationships: []
      }
      founder_memory: {
        Row: {
          active: boolean
          came_from: string | null
          created_at: string
          id: string
          rule: string
          scope: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          came_from?: string | null
          created_at?: string
          id?: string
          rule: string
          scope?: string
        }
        Update: {
          active?: boolean
          came_from?: string | null
          created_at?: string
          id?: string
          rule?: string
          scope?: string
        }
        Relationships: []
      }
      founder_open_times: {
        Row: {
          created_at: string
          day: string
          end_time: string
          id: string
          note: string | null
          start_time: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day: string
          end_time: string
          id?: string
          note?: string | null
          start_time: string
        }
        Update: {
          created_at?: string
          day?: string
          end_time?: string
          id?: string
          note?: string | null
          start_time?: string
        }
        Relationships: []
      }
      founder_permissions: {
        Row: {
          level: string
          module: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          level: string
          module: string
          updated_at?: string
        }
        Update: {
          level?: string
          module?: string
          updated_at?: string
        }
        Relationships: []
      }
      founder_private_items: {
        Row: {
          created_at: string
          done_at: string | null
          goal: number | null
          id: string
          item_date: string | null
          kind: string
          life: string
          minutes: number | null
          note: string | null
          progress: number
          removed_at: string | null
          series_id: string | null
          share_show: string[]
          share_words: string | null
          sort_order: number
          stage: string
          start_time: string | null
          title: string
          topic: string | null
          updated_at: string
          visibility: string | null
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          done_at?: string | null
          goal?: number | null
          id?: string
          item_date?: string | null
          kind?: string
          life?: string
          minutes?: number | null
          note?: string | null
          progress?: number
          removed_at?: string | null
          series_id?: string | null
          share_show?: string[]
          share_words?: string | null
          sort_order?: number
          stage?: string
          start_time?: string | null
          title: string
          topic?: string | null
          updated_at?: string
          visibility?: string | null
          weekday?: number | null
        }
        Update: {
          created_at?: string
          done_at?: string | null
          goal?: number | null
          id?: string
          item_date?: string | null
          kind?: string
          life?: string
          minutes?: number | null
          note?: string | null
          progress?: number
          removed_at?: string | null
          series_id?: string | null
          share_show?: string[]
          share_words?: string | null
          sort_order?: number
          stage?: string
          start_time?: string | null
          title?: string
          topic?: string | null
          updated_at?: string
          visibility?: string | null
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "founder_private_items_series_id_fkey"
            columns: ["series_id"]
            isOneToOne: false
            referencedRelation: "founder_series"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_proposals: {
        Row: {
          answer: string | null
          created_at: string
          day: string
          decided_at: string | null
          id: string
          item_id: string | null
          minutes: number
          note: string | null
          start_time: string
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          created_at?: string
          day: string
          decided_at?: string | null
          id?: string
          item_id?: string | null
          minutes: number
          note?: string | null
          start_time: string
          status?: string
          title: string
        }
        Update: {
          answer?: string | null
          created_at?: string
          day?: string
          decided_at?: string | null
          id?: string
          item_id?: string | null
          minutes?: number
          note?: string | null
          start_time?: string
          status?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "founder_proposals_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "founder_private_items"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_schedule_tries: {
        Row: {
          at: string
          day: string
          id: number
        }
        ComputedFields: never
        Insert: {
          at?: string
          day: string
          id?: never
        }
        Update: {
          at?: string
          day?: string
          id?: never
        }
        Relationships: []
      }
      founder_series: {
        Row: {
          created_at: string
          id: string
          share_show: string[]
          share_words: string | null
          visibility: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          share_show?: string[]
          share_words?: string | null
          visibility?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          share_show?: string[]
          share_words?: string | null
          visibility?: string | null
        }
        Relationships: []
      }
      founder_settings: {
        Row: {
          brand_start: string | null
          buffer_minutes: number
          daily_writing: boolean
          day_end: string
          day_start: string
          decisions_a_day: number
          instructor_id: string | null
          jobs_a_day: number
          max_run_minutes: number
          max_work_minutes: number
          metrics: string[]
          paused: boolean
          payday_offset_days: number | null
          singleton: boolean
          thought_draft: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand_start?: string | null
          buffer_minutes?: number
          daily_writing?: boolean
          day_end?: string
          day_start?: string
          decisions_a_day?: number
          instructor_id?: string | null
          jobs_a_day?: number
          max_run_minutes?: number
          max_work_minutes?: number
          metrics?: string[]
          paused?: boolean
          payday_offset_days?: number | null
          singleton?: boolean
          thought_draft?: string | null
          updated_at?: string
        }
        Update: {
          brand_start?: string | null
          buffer_minutes?: number
          daily_writing?: boolean
          day_end?: string
          day_start?: string
          decisions_a_day?: number
          instructor_id?: string | null
          jobs_a_day?: number
          max_run_minutes?: number
          max_work_minutes?: number
          metrics?: string[]
          paused?: boolean
          payday_offset_days?: number | null
          singleton?: boolean
          thought_draft?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      founder_shared_files: {
        Row: {
          bytes: number
          created_at: string
          id: string
          item_id: string
          name: string
          path: string
          side: string
        }
        ComputedFields: never
        Insert: {
          bytes: number
          created_at?: string
          id?: string
          item_id: string
          name: string
          path: string
          side?: string
        }
        Update: {
          bytes?: number
          created_at?: string
          id?: string
          item_id?: string
          name?: string
          path?: string
          side?: string
        }
        Relationships: [
          {
            foreignKeyName: "founder_shared_files_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "founder_shared_items"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_shared_items: {
        Row: {
          access: string
          assigned: string
          case_id: string | null
          created_at: string
          created_by: string | null
          done_at: string | null
          done_by: string | null
          event_key: string | null
          follow_up_at: string | null
          id: string
          item_date: string | null
          kind: string
          minutes: number | null
          needs_review: boolean
          note: string | null
          offer: string | null
          offer_at: string | null
          offer_reply: string | null
          offer_words: string | null
          removed_at: string | null
          repeat: string | null
          repeat_by: string | null
          repeat_day: number | null
          repeat_from: string | null
          repeat_of: string | null
          revoked_at: string | null
          stage: string
          start_time: string | null
          steps: Json | null
          template_key: string | null
          title: string
          updated_at: string
          urgent: boolean
          waiting_on: string | null
        }
        ComputedFields: never
        Insert: {
          access?: string
          assigned?: string
          case_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          event_key?: string | null
          follow_up_at?: string | null
          id?: string
          item_date?: string | null
          kind?: string
          minutes?: number | null
          needs_review?: boolean
          note?: string | null
          offer?: string | null
          offer_at?: string | null
          offer_reply?: string | null
          offer_words?: string | null
          removed_at?: string | null
          repeat?: string | null
          repeat_by?: string | null
          repeat_day?: number | null
          repeat_from?: string | null
          repeat_of?: string | null
          revoked_at?: string | null
          stage?: string
          start_time?: string | null
          steps?: Json | null
          template_key?: string | null
          title: string
          updated_at?: string
          urgent?: boolean
          waiting_on?: string | null
        }
        Update: {
          access?: string
          assigned?: string
          case_id?: string | null
          created_at?: string
          created_by?: string | null
          done_at?: string | null
          done_by?: string | null
          event_key?: string | null
          follow_up_at?: string | null
          id?: string
          item_date?: string | null
          kind?: string
          minutes?: number | null
          needs_review?: boolean
          note?: string | null
          offer?: string | null
          offer_at?: string | null
          offer_reply?: string | null
          offer_words?: string | null
          removed_at?: string | null
          repeat?: string | null
          repeat_by?: string | null
          repeat_day?: number | null
          repeat_from?: string | null
          repeat_of?: string | null
          revoked_at?: string | null
          stage?: string
          start_time?: string | null
          steps?: Json | null
          template_key?: string | null
          title?: string
          updated_at?: string
          urgent?: boolean
          waiting_on?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "founder_shared_items_case_fkey"
            columns: ["case_id"]
            isOneToOne: false
            referencedRelation: "founder_cases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "founder_shared_items_repeat_of_fkey"
            columns: ["repeat_of"]
            isOneToOne: true
            referencedRelation: "founder_shared_items"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_shared_messages: {
        Row: {
          created_at: string
          id: string
          item_id: string
          seen_at: string | null
          side: string
          words: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          seen_at?: string | null
          side?: string
          words: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          seen_at?: string | null
          side?: string
          words?: string
        }
        Relationships: [
          {
            foreignKeyName: "founder_shared_messages_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "founder_shared_items"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_thought_parts: {
        Row: {
          agent: string | null
          created_at: string
          day_words: string | null
          earlier: NonNullable<Json>
          goes_to: string
          hold: boolean
          id: string
          item_date: string | null
          pile: string
          routed_id: string | null
          routed_table: string | null
          sort_order: number
          state: string
          thought_id: string
          updated_at: string
          why: string | null
          words: string
        }
        ComputedFields: never
        Insert: {
          agent?: string | null
          created_at?: string
          day_words?: string | null
          earlier?: NonNullable<Json>
          goes_to?: string
          hold?: boolean
          id?: string
          item_date?: string | null
          pile?: string
          routed_id?: string | null
          routed_table?: string | null
          sort_order?: number
          state?: string
          thought_id: string
          updated_at?: string
          why?: string | null
          words: string
        }
        Update: {
          agent?: string | null
          created_at?: string
          day_words?: string | null
          earlier?: NonNullable<Json>
          goes_to?: string
          hold?: boolean
          id?: string
          item_date?: string | null
          pile?: string
          routed_id?: string | null
          routed_table?: string | null
          sort_order?: number
          state?: string
          thought_id?: string
          updated_at?: string
          why?: string | null
          words?: string
        }
        Relationships: [
          {
            foreignKeyName: "founder_thought_parts_agent_fkey"
            columns: ["agent"]
            isOneToOne: false
            referencedRelation: "founder_agents"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "founder_thought_parts_thought_id_fkey"
            columns: ["thought_id"]
            isOneToOne: false
            referencedRelation: "founder_thoughts"
            referencedColumns: ["id"]
          },
        ]
      }
      founder_thoughts: {
        Row: {
          created_at: string
          id: string
          spoken: boolean
          words: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          spoken?: boolean
          words: string
        }
        Update: {
          created_at?: string
          id?: string
          spoken?: boolean
          words?: string
        }
        Relationships: []
      }
      founder_work_done: {
        Row: {
          decided_at: string
          decision: string
          key: string
          kind: string
          words: string | null
        }
        ComputedFields: never
        Insert: {
          decided_at?: string
          decision: string
          key: string
          kind: string
          words?: string | null
        }
        Update: {
          decided_at?: string
          decision?: string
          key?: string
          kind?: string
          words?: string | null
        }
        Relationships: []
      }
      gift_card_offers: {
        Row: {
          blurb: string | null
          class_offer_key: string | null
          covers_service_ids: string[]
          created_at: string
          display_order: number
          ends_at: string | null
          id: string
          is_active: boolean
          label: string
          offer_key: string
          price_cents: number
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          blurb?: string | null
          class_offer_key?: string | null
          covers_service_ids?: string[]
          created_at?: string
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          label: string
          offer_key: string
          price_cents: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          blurb?: string | null
          class_offer_key?: string | null
          covers_service_ids?: string[]
          created_at?: string
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          label?: string
          offer_key?: string
          price_cents?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_card_offers_class_offer_key_fkey"
            columns: ["class_offer_key"]
            isOneToOne: false
            referencedRelation: "seasonal_class_offers"
            referencedColumns: ["key"]
          },
        ]
      }
      gift_card_redemptions: {
        Row: {
          amount_cents: number
          applied_to_id: string | null
          applied_to_type: string | null
          balance_after_cents: number
          created_at: string
          gift_card_id: string
          id: string
          notes: string | null
          redeemed_by_member_id: string | null
          redeemed_by_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          applied_to_id?: string | null
          applied_to_type?: string | null
          balance_after_cents: number
          created_at?: string
          gift_card_id: string
          id?: string
          notes?: string | null
          redeemed_by_member_id?: string | null
          redeemed_by_user_id?: string | null
        }
        Update: {
          amount_cents?: number
          applied_to_id?: string | null
          applied_to_type?: string | null
          balance_after_cents?: number
          created_at?: string
          gift_card_id?: string
          id?: string
          notes?: string | null
          redeemed_by_member_id?: string | null
          redeemed_by_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gift_card_redemptions_gift_card_id_fkey"
            columns: ["gift_card_id"]
            isOneToOne: false
            referencedRelation: "gift_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_card_redemptions_redeemed_by_member_id_fkey"
            columns: ["redeemed_by_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_card_redemptions_redeemed_by_member_id_fkey"
            columns: ["redeemed_by_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_card_redemptions_redeemed_by_member_id_fkey"
            columns: ["redeemed_by_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_cards: {
        Row: {
          amount_cents: number
          balance_cents: number
          class_offer_key: string | null
          code: string
          covers_service_ids: string[] | null
          created_at: string
          custom_message: string | null
          delivered_at: string | null
          email_sent_at: string | null
          expires_at: string | null
          first_redeemed_at: string | null
          gift_offer_id: string | null
          hide_amount: boolean
          id: string
          issued_by: string | null
          member_only_user_id: string | null
          notes: string | null
          payment_hold_at: string | null
          payment_hold_reason: string | null
          payment_method: string
          payment_reference: string | null
          purchase_source: string
          purchaser_email: string | null
          purchaser_member_id: string | null
          purchaser_name: string | null
          purchaser_user_id: string | null
          recipient_email: string
          recipient_name: string
          redeemed_class_pass_id: string | null
          refunded_cents: number
          scheduled_send_at: string | null
          service_label: string | null
          spa_service_id: string | null
          status: string
          stripe_payment_intent_id: string | null
          tip_cents: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          balance_cents: number
          class_offer_key?: string | null
          code: string
          covers_service_ids?: string[] | null
          created_at?: string
          custom_message?: string | null
          delivered_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          first_redeemed_at?: string | null
          gift_offer_id?: string | null
          hide_amount?: boolean
          id?: string
          issued_by?: string | null
          member_only_user_id?: string | null
          notes?: string | null
          payment_hold_at?: string | null
          payment_hold_reason?: string | null
          payment_method: string
          payment_reference?: string | null
          purchase_source?: string
          purchaser_email?: string | null
          purchaser_member_id?: string | null
          purchaser_name?: string | null
          purchaser_user_id?: string | null
          recipient_email: string
          recipient_name: string
          redeemed_class_pass_id?: string | null
          refunded_cents?: number
          scheduled_send_at?: string | null
          service_label?: string | null
          spa_service_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          tip_cents?: number
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          balance_cents?: number
          class_offer_key?: string | null
          code?: string
          covers_service_ids?: string[] | null
          created_at?: string
          custom_message?: string | null
          delivered_at?: string | null
          email_sent_at?: string | null
          expires_at?: string | null
          first_redeemed_at?: string | null
          gift_offer_id?: string | null
          hide_amount?: boolean
          id?: string
          issued_by?: string | null
          member_only_user_id?: string | null
          notes?: string | null
          payment_hold_at?: string | null
          payment_hold_reason?: string | null
          payment_method?: string
          payment_reference?: string | null
          purchase_source?: string
          purchaser_email?: string | null
          purchaser_member_id?: string | null
          purchaser_name?: string | null
          purchaser_user_id?: string | null
          recipient_email?: string
          recipient_name?: string
          redeemed_class_pass_id?: string | null
          refunded_cents?: number
          scheduled_send_at?: string | null
          service_label?: string | null
          spa_service_id?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          tip_cents?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_cards_class_offer_key_fkey"
            columns: ["class_offer_key"]
            isOneToOne: false
            referencedRelation: "seasonal_class_offers"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "gift_cards_purchaser_member_id_fkey"
            columns: ["purchaser_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_cards_purchaser_member_id_fkey"
            columns: ["purchaser_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_cards_purchaser_member_id_fkey"
            columns: ["purchaser_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gift_cards_spa_service_id_fkey"
            columns: ["spa_service_id"]
            isOneToOne: false
            referencedRelation: "spa_services"
            referencedColumns: ["id"]
          },
        ]
      }
      gift_pass_claim_tokens: {
        Row: {
          created_at: string
          pass_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          pass_id: string
          token: string
        }
        Update: {
          created_at?: string
          pass_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "gift_pass_claim_tokens_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: true
            referencedRelation: "class_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_milestones: {
        Row: {
          achieved_at: string | null
          created_at: string | null
          goal_id: string
          id: string
          milestone_label: string
          milestone_value: number
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string | null
          created_at?: string | null
          goal_id: string
          id?: string
          milestone_label: string
          milestone_value: number
        }
        Update: {
          achieved_at?: string | null
          created_at?: string | null
          goal_id?: string
          id?: string
          milestone_label?: string
          milestone_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "goal_milestones_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "member_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      goal_progress_logs: {
        Row: {
          created_at: string | null
          goal_id: string
          id: string
          logged_at: string | null
          notes: string | null
          progress_value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          goal_id: string
          id?: string
          logged_at?: string | null
          notes?: string | null
          progress_value: number
        }
        Update: {
          created_at?: string | null
          goal_id?: string
          id?: string
          logged_at?: string | null
          notes?: string | null
          progress_value?: number
        }
        Relationships: [
          {
            foreignKeyName: "goal_progress_logs_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "member_goals"
            referencedColumns: ["id"]
          },
        ]
      }
      google_review_messages: {
        Row: {
          attempted_at: string | null
          channel: string
          detail: string | null
          due_at: string
          id: string
          request_id: string
          sent_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          channel: string
          detail?: string | null
          due_at: string
          id?: string
          request_id: string
          sent_at?: string | null
          status?: string
        }
        Update: {
          attempted_at?: string | null
          channel?: string
          detail?: string | null
          due_at?: string
          id?: string
          request_id?: string
          sent_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_review_messages_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "google_review_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      google_review_people: {
        Row: {
          created_at: string
          email: string | null
          id: string
          marked_by: string | null
          name: string | null
          phone: string | null
          reviewed_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          marked_by?: string | null
          name?: string | null
          phone?: string | null
          reviewed_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          marked_by?: string | null
          name?: string | null
          phone?: string | null
          reviewed_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      google_review_requests: {
        Row: {
          email: string | null
          first_name: string | null
          id: string
          phone: string | null
          reserved_at: string
          source: string
          user_id: string | null
          visit_at: string
          visit_id: string
          visit_type: string
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          first_name?: string | null
          id?: string
          phone?: string | null
          reserved_at?: string
          source: string
          user_id?: string | null
          visit_at: string
          visit_id: string
          visit_type: string
        }
        Update: {
          email?: string | null
          first_name?: string | null
          id?: string
          phone?: string | null
          reserved_at?: string
          source?: string
          user_id?: string | null
          visit_at?: string
          visit_id?: string
          visit_type?: string
        }
        Relationships: []
      }
      google_review_settings: {
        Row: {
          activated_at: string
          enabled: boolean
          id: boolean
          last_attempt_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          enabled?: boolean
          id?: boolean
          last_attempt_at?: string | null
        }
        Update: {
          activated_at?: string
          enabled?: boolean
          id?: boolean
          last_attempt_at?: string | null
        }
        Relationships: []
      }
      guest_feedback: {
        Row: {
          comment: string | null
          created_at: string
          feedback_token: string
          guest_email: string | null
          guest_name: string | null
          guest_pass_id: string | null
          id: string
          rating: number
          submitted_at: string
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string
          feedback_token: string
          guest_email?: string | null
          guest_name?: string | null
          guest_pass_id?: string | null
          id?: string
          rating: number
          submitted_at?: string
        }
        Update: {
          comment?: string | null
          created_at?: string
          feedback_token?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_pass_id?: string | null
          id?: string
          rating?: number
          submitted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_feedback_guest_pass_id_fkey"
            columns: ["guest_pass_id"]
            isOneToOne: false
            referencedRelation: "guest_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_passes: {
        Row: {
          add_ons: Json | null
          admin_notes: string | null
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          checked_in_by: string | null
          created_at: string | null
          expires_at: string | null
          feedback_email_sent_at: string | null
          feedback_token: string | null
          follow_up_notes: string | null
          follow_up_status: string | null
          guest_email: string | null
          guest_gender: string | null
          guest_name: string
          id: string
          member_referral: string | null
          no_show: boolean | null
          payment_method: string | null
          phone_number: string | null
          price_paid: number
          purchased_at: string | null
          referring_member_id: string | null
          sold_by: string | null
          status: string
          stripe_customer_id: string | null
          stripe_payment_id: string | null
          used_at: string | null
          user_id: string | null
          valid_date: string | null
          visit_completed_at: string | null
          visit_interests: string[] | null
          visit_notes: string | null
        }
        ComputedFields: never
        Insert: {
          add_ons?: Json | null
          admin_notes?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          checked_in_by?: string | null
          created_at?: string | null
          expires_at?: string | null
          feedback_email_sent_at?: string | null
          feedback_token?: string | null
          follow_up_notes?: string | null
          follow_up_status?: string | null
          guest_email?: string | null
          guest_gender?: string | null
          guest_name: string
          id?: string
          member_referral?: string | null
          no_show?: boolean | null
          payment_method?: string | null
          phone_number?: string | null
          price_paid?: number
          purchased_at?: string | null
          referring_member_id?: string | null
          sold_by?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_id?: string | null
          used_at?: string | null
          user_id?: string | null
          valid_date?: string | null
          visit_completed_at?: string | null
          visit_interests?: string[] | null
          visit_notes?: string | null
        }
        Update: {
          add_ons?: Json | null
          admin_notes?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          checked_in_by?: string | null
          created_at?: string | null
          expires_at?: string | null
          feedback_email_sent_at?: string | null
          feedback_token?: string | null
          follow_up_notes?: string | null
          follow_up_status?: string | null
          guest_email?: string | null
          guest_gender?: string | null
          guest_name?: string
          id?: string
          member_referral?: string | null
          no_show?: boolean | null
          payment_method?: string | null
          phone_number?: string | null
          price_paid?: number
          purchased_at?: string | null
          referring_member_id?: string | null
          sold_by?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_id?: string | null
          used_at?: string | null
          user_id?: string | null
          valid_date?: string | null
          visit_completed_at?: string | null
          visit_interests?: string[] | null
          visit_notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guest_passes_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_passes_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guest_passes_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      guest_services: {
        Row: {
          amount: number
          charged_by: string | null
          created_at: string
          guest_email: string | null
          guest_name: string
          guest_pass_id: string | null
          id: string
          notes: string | null
          service_category: string
          service_date: string
          service_name: string
          status: string
          stripe_customer_id: string | null
          stripe_payment_intent_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          charged_by?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name: string
          guest_pass_id?: string | null
          id?: string
          notes?: string | null
          service_category?: string
          service_date?: string
          service_name: string
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          charged_by?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name?: string
          guest_pass_id?: string | null
          id?: string
          notes?: string | null
          service_category?: string
          service_date?: string
          service_name?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_payment_intent_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guest_services_guest_pass_id_fkey"
            columns: ["guest_pass_id"]
            isOneToOne: false
            referencedRelation: "guest_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      gut_reset_purchases: {
        Row: {
          amount_cents: number
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string | null
          id: string
          option: string
          session_id: string
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          customer_email: string
          customer_name: string
          customer_phone?: string | null
          id?: string
          option: string
          session_id: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string | null
          id?: string
          option?: string
          session_id?: string
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "gut_reset_purchases_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "gut_reset_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gut_reset_purchases_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "gut_reset_sessions_public"
            referencedColumns: ["id"]
          },
        ]
      }
      gut_reset_sessions: {
        Row: {
          capacity: number | null
          created_at: string
          id: string
          length_days: number
          notes: string | null
          spots_taken: number
          start_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string
          id?: string
          length_days: number
          notes?: string | null
          spots_taken?: number
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          capacity?: number | null
          created_at?: string
          id?: string
          length_days?: number
          notes?: string | null
          spots_taken?: number
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      habit_logs: {
        Row: {
          count: number | null
          created_at: string | null
          habit_id: string
          id: string
          logged_at: string | null
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number | null
          created_at?: string | null
          habit_id: string
          id?: string
          logged_at?: string | null
          notes?: string | null
          user_id: string
        }
        Update: {
          count?: number | null
          created_at?: string | null
          habit_id?: string
          id?: string
          logged_at?: string | null
          notes?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habit_logs_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
        ]
      }
      habit_streaks: {
        Row: {
          current_streak: number | null
          habit_id: string
          id: string
          last_logged_date: string | null
          longest_streak: number | null
          member_id: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          current_streak?: number | null
          habit_id: string
          id?: string
          last_logged_date?: string | null
          longest_streak?: number | null
          member_id: string
          updated_at?: string | null
        }
        Update: {
          current_streak?: number | null
          habit_id?: string
          id?: string
          last_logged_date?: string | null
          longest_streak?: number | null
          member_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "habit_streaks_habit_id_fkey"
            columns: ["habit_id"]
            isOneToOne: false
            referencedRelation: "habits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habit_streaks_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habit_streaks_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habit_streaks_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      habits: {
        Row: {
          created_at: string | null
          description: string | null
          frequency: string | null
          id: string
          is_active: boolean | null
          member_id: string
          name: string
          target_count: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          member_id: string
          name: string
          target_count?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          description?: string | null
          frequency?: string | null
          id?: string
          is_active?: boolean | null
          member_id?: string
          name?: string
          target_count?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "habits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "habits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      higher_self_society_interest: {
        Row: {
          added_by: string | null
          book_reason: string | null
          book_suggestion: string | null
          created_at: string
          email: string
          full_name: string
          guest_name: string | null
          guest_requested: boolean
          guest_status: string
          id: string
          is_founding: boolean
          is_member: boolean
          joined_round_at: string | null
          joined_round_key: string | null
          member_id: string | null
          membership_type: string | null
          phone: string | null
          preferred_rhythm: string | null
          source: string
          staff_note: string | null
          status: string
          themes: string[]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          book_reason?: string | null
          book_suggestion?: string | null
          created_at?: string
          email: string
          full_name: string
          guest_name?: string | null
          guest_requested?: boolean
          guest_status?: string
          id?: string
          is_founding?: boolean
          is_member?: boolean
          joined_round_at?: string | null
          joined_round_key?: string | null
          member_id?: string | null
          membership_type?: string | null
          phone?: string | null
          preferred_rhythm?: string | null
          source?: string
          staff_note?: string | null
          status?: string
          themes?: string[]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          added_by?: string | null
          book_reason?: string | null
          book_suggestion?: string | null
          created_at?: string
          email?: string
          full_name?: string
          guest_name?: string | null
          guest_requested?: boolean
          guest_status?: string
          id?: string
          is_founding?: boolean
          is_member?: boolean
          joined_round_at?: string | null
          joined_round_key?: string | null
          member_id?: string | null
          membership_type?: string | null
          phone?: string | null
          preferred_rhythm?: string | null
          source?: string
          staff_note?: string | null
          status?: string
          themes?: string[]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      instructor_pay_items: {
        Row: {
          adjusted_at: string | null
          adjusted_by: string | null
          amount: number
          attendance_count: number
          created_at: string
          description: string
          id: string
          instructor_id: string
          is_manual: boolean
          is_paid_class: boolean
          item_date: string
          no_show_count: number
          notes: string | null
          period_id: string
          rate: number
          session_id: string | null
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adjusted_at?: string | null
          adjusted_by?: string | null
          amount?: number
          attendance_count?: number
          created_at?: string
          description: string
          id?: string
          instructor_id: string
          is_manual?: boolean
          is_paid_class?: boolean
          item_date: string
          no_show_count?: number
          notes?: string | null
          period_id: string
          rate?: number
          session_id?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          adjusted_at?: string | null
          adjusted_by?: string | null
          amount?: number
          attendance_count?: number
          created_at?: string
          description?: string
          id?: string
          instructor_id?: string
          is_manual?: boolean
          is_paid_class?: boolean
          item_date?: string
          no_show_count?: number
          notes?: string | null
          period_id?: string
          rate?: number
          session_id?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructor_pay_items_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_items_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_items_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_items_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "instructor_pay_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_items_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      instructor_pay_periods: {
        Row: {
          auto_roll: boolean
          created_at: string
          end_date: string
          id: string
          instructor_id: string
          paid_at: string | null
          paid_by: string | null
          payment_note: string | null
          rate_per_class: number
          start_date: string
          status: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_roll?: boolean
          created_at?: string
          end_date: string
          id?: string
          instructor_id: string
          paid_at?: string | null
          paid_by?: string | null
          payment_note?: string | null
          rate_per_class?: number
          start_date: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Update: {
          auto_roll?: boolean
          created_at?: string
          end_date?: string
          id?: string
          instructor_id?: string
          paid_at?: string | null
          paid_by?: string | null
          payment_note?: string | null
          rate_per_class?: number
          start_date?: string
          status?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "instructor_pay_periods_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_periods_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "instructor_pay_periods_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      instructors: {
        Row: {
          bio: string | null
          can_edit_others_appointments: boolean
          can_self_book: boolean
          created_at: string
          default_location_id: string | null
          default_per_class_rate: number
          email: string
          employment_status: string
          first_name: string
          hourly_rate: number
          id: string
          invited_at: string | null
          is_active: boolean
          is_master: boolean
          is_public_pt: boolean
          last_login_at: string | null
          last_name: string
          pay_type: Database["public"]["Enums"]["instructor_pay_type"]
          phone: string | null
          photo_url: string | null
          portal_enabled: boolean
          schedule_color: string | null
          specialties: string[] | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          can_edit_others_appointments?: boolean
          can_self_book?: boolean
          created_at?: string
          default_location_id?: string | null
          default_per_class_rate?: number
          email: string
          employment_status?: string
          first_name: string
          hourly_rate?: number
          id?: string
          invited_at?: string | null
          is_active?: boolean
          is_master?: boolean
          is_public_pt?: boolean
          last_login_at?: string | null
          last_name: string
          pay_type?: Database["public"]["Enums"]["instructor_pay_type"]
          phone?: string | null
          photo_url?: string | null
          portal_enabled?: boolean
          schedule_color?: string | null
          specialties?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          can_edit_others_appointments?: boolean
          can_self_book?: boolean
          created_at?: string
          default_location_id?: string | null
          default_per_class_rate?: number
          email?: string
          employment_status?: string
          first_name?: string
          hourly_rate?: number
          id?: string
          invited_at?: string | null
          is_active?: boolean
          is_master?: boolean
          is_public_pt?: boolean
          last_login_at?: string | null
          last_name?: string
          pay_type?: Database["public"]["Enums"]["instructor_pay_type"]
          phone?: string | null
          photo_url?: string | null
          portal_enabled?: boolean
          schedule_color?: string | null
          specialties?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "instructors_default_location_id_fkey"
            columns: ["default_location_id"]
            isOneToOne: false
            referencedRelation: "pt_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      kids_care_bookings: {
        Row: {
          age_group: string | null
          booking_date: string
          cancellation_reason: string | null
          cancelled_at: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          checked_out_at: string | null
          checked_out_by: string | null
          child_age: number
          child_dob: string | null
          child_name: string
          created_at: string
          end_time: string
          id: string
          member_id: string
          parent_confirmed_at: string | null
          parent_confirmed_pickup: boolean
          parent_notes: string | null
          pass_id: string | null
          room: string | null
          special_instructions: string | null
          start_time: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          age_group?: string | null
          booking_date: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          child_age: number
          child_dob?: string | null
          child_name: string
          created_at?: string
          end_time: string
          id?: string
          member_id: string
          parent_confirmed_at?: string | null
          parent_confirmed_pickup?: boolean
          parent_notes?: string | null
          pass_id?: string | null
          room?: string | null
          special_instructions?: string | null
          start_time: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          age_group?: string | null
          booking_date?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          checked_out_at?: string | null
          checked_out_by?: string | null
          child_age?: number
          child_dob?: string | null
          child_name?: string
          created_at?: string
          end_time?: string
          id?: string
          member_id?: string
          parent_confirmed_at?: string | null
          parent_confirmed_pickup?: boolean
          parent_notes?: string | null
          pass_id?: string | null
          room?: string | null
          special_instructions?: string | null
          start_time?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kids_care_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kids_care_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kids_care_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kids_care_bookings_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "class_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      kids_care_children: {
        Row: {
          allergies: string | null
          authorized_pickup_persons: string | null
          created_at: string
          date_of_birth: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string
          id: string
          is_active: boolean
          medical_conditions: string | null
          medications: string | null
          photo_release: boolean
          preferred_activities: string | null
          relationship_to_child: string | null
          special_instructions: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string | null
          authorized_pickup_persons?: string | null
          created_at?: string
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name: string
          id?: string
          is_active?: boolean
          medical_conditions?: string | null
          medications?: string | null
          photo_release?: boolean
          preferred_activities?: string | null
          relationship_to_child?: string | null
          special_instructions?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string | null
          authorized_pickup_persons?: string | null
          created_at?: string
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string
          id?: string
          is_active?: boolean
          medical_conditions?: string | null
          medications?: string | null
          photo_release?: boolean
          preferred_activities?: string | null
          relationship_to_child?: string | null
          special_instructions?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      kids_care_hour_requests: {
        Row: {
          created_at: string
          id: string
          notes: string | null
          preferred_days: string[]
          preferred_end_time: string | null
          preferred_start_time: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          notes?: string | null
          preferred_days?: string[]
          preferred_end_time?: string | null
          preferred_start_time?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          notes?: string | null
          preferred_days?: string[]
          preferred_end_time?: string | null
          preferred_start_time?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      kids_care_hour_slots: {
        Row: {
          close_time: string
          created_at: string | null
          created_by: string | null
          id: string
          label: string | null
          notes: string | null
          open_time: string
          slot_date: string
          staff_name: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          close_time: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          open_time: string
          slot_date: string
          staff_name?: string | null
          updated_at?: string | null
        }
        Update: {
          close_time?: string
          created_at?: string | null
          created_by?: string | null
          id?: string
          label?: string | null
          notes?: string | null
          open_time?: string
          slot_date?: string
          staff_name?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      kids_care_hours: {
        Row: {
          close_time: string
          created_at: string
          created_by: string | null
          day_of_week: number
          id: string
          is_closed: boolean
          notes: string | null
          open_time: string
          updated_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          close_time: string
          created_at?: string
          created_by?: string | null
          day_of_week: number
          id?: string
          is_closed?: boolean
          notes?: string | null
          open_time: string
          updated_at?: string
          week_start: string
        }
        Update: {
          close_time?: string
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          id?: string
          is_closed?: boolean
          notes?: string | null
          open_time?: string
          updated_at?: string
          week_start?: string
        }
        Relationships: []
      }
      kids_care_interest_waitlist: {
        Row: {
          children_ages: string | null
          children_count: number | null
          created_at: string | null
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          notes: string | null
          phone: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          children_ages?: string | null
          children_count?: number | null
          created_at?: string | null
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          children_ages?: string | null
          children_count?: number | null
          created_at?: string | null
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      kids_care_pass_end_notices: {
        Row: {
          email_status: string | null
          ended_reason: string
          pass_id: string
          sent_at: string
          sms_status: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email_status?: string | null
          ended_reason: string
          pass_id: string
          sent_at?: string
          sms_status?: string | null
          user_id: string
        }
        Update: {
          email_status?: string | null
          ended_reason?: string
          pass_id?: string
          sent_at?: string
          sms_status?: string | null
          user_id?: string
        }
        Relationships: []
      }
      kiosk_settings: {
        Row: {
          id: string
          pin_hash: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          pin_hash?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: string
          pin_hash?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      manual_charges: {
        Row: {
          amount: number
          application_id: string | null
          arrears_settled_at: string | null
          charged_by: string | null
          created_at: string
          description: string
          failed_at: string | null
          id: string
          member_id: string | null
          metadata: NonNullable<Json>
          note: string | null
          refund_method: string | null
          refund_notes: string | null
          refunded_at: string | null
          refunded_by: string | null
          status: string
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          application_id?: string | null
          arrears_settled_at?: string | null
          charged_by?: string | null
          created_at?: string
          description: string
          failed_at?: string | null
          id?: string
          member_id?: string | null
          metadata?: NonNullable<Json>
          note?: string | null
          refund_method?: string | null
          refund_notes?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          application_id?: string | null
          arrears_settled_at?: string | null
          charged_by?: string | null
          created_at?: string
          description?: string
          failed_at?: string | null
          id?: string
          member_id?: string | null
          metadata?: NonNullable<Json>
          note?: string | null
          refund_method?: string | null
          refund_notes?: string | null
          refunded_at?: string | null
          refunded_by?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_charges_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_charges_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_charges_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_charges_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_campaigns: {
        Row: {
          audience_key: string
          blocks: NonNullable<Json>
          created_at: string
          created_by: string | null
          custom_html: string | null
          event_tag: string
          id: string
          last_error: string | null
          name: string
          preheader: string
          scheduled_at: string | null
          send_email: boolean
          send_sms: boolean
          sent_at: string | null
          sms_body: string
          sms_image_url: string | null
          stats: NonNullable<Json>
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_key?: string
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          custom_html?: string | null
          event_tag?: string
          id?: string
          last_error?: string | null
          name?: string
          preheader?: string
          scheduled_at?: string | null
          send_email?: boolean
          send_sms?: boolean
          sent_at?: string | null
          sms_body?: string
          sms_image_url?: string | null
          stats?: NonNullable<Json>
          status?: string
          subject?: string
          updated_at?: string
        }
        Update: {
          audience_key?: string
          blocks?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          custom_html?: string | null
          event_tag?: string
          id?: string
          last_error?: string | null
          name?: string
          preheader?: string
          scheduled_at?: string | null
          send_email?: boolean
          send_sms?: boolean
          sent_at?: string | null
          sms_body?: string
          sms_image_url?: string | null
          stats?: NonNullable<Json>
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: []
      }
      marketing_contacts: {
        Row: {
          created_at: string
          email: string | null
          external_metadata: NonNullable<Json>
          first_name: string | null
          id: string
          imported_at: string
          last_name: string | null
          linked_member_id: string | null
          linked_non_member_id: string | null
          opted_in_email: boolean | null
          opted_in_sms: boolean | null
          phone: string | null
          segment: string
          segment_tags: string[] | null
          source: Database["public"]["Enums"]["marketing_source"]
          source_label: string | null
          unsubscribed_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          external_metadata?: NonNullable<Json>
          first_name?: string | null
          id?: string
          imported_at?: string
          last_name?: string | null
          linked_member_id?: string | null
          linked_non_member_id?: string | null
          opted_in_email?: boolean | null
          opted_in_sms?: boolean | null
          phone?: string | null
          segment?: string
          segment_tags?: string[] | null
          source?: Database["public"]["Enums"]["marketing_source"]
          source_label?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          external_metadata?: NonNullable<Json>
          first_name?: string | null
          id?: string
          imported_at?: string
          last_name?: string | null
          linked_member_id?: string | null
          linked_non_member_id?: string | null
          opted_in_email?: boolean | null
          opted_in_sms?: boolean | null
          phone?: string | null
          segment?: string
          segment_tags?: string[] | null
          source?: Database["public"]["Enums"]["marketing_source"]
          source_label?: string | null
          unsubscribed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_contacts_linked_member_id_fkey"
            columns: ["linked_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_contacts_linked_member_id_fkey"
            columns: ["linked_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_contacts_linked_member_id_fkey"
            columns: ["linked_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_contacts_linked_non_member_id_fkey"
            columns: ["linked_non_member_id"]
            isOneToOne: false
            referencedRelation: "non_member_profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_events: {
        Row: {
          campaign_id: string
          detail: string | null
          email: string
          event: string
          first_at: string
          hits: number
          id: string
          last_at: string
          last_url: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          detail?: string | null
          email: string
          event: string
          first_at?: string
          hits?: number
          id?: string
          last_at?: string
          last_url?: string | null
        }
        Update: {
          campaign_id?: string
          detail?: string | null
          email?: string
          event?: string
          first_at?: string
          hits?: number
          id?: string
          last_at?: string
          last_url?: string | null
        }
        Relationships: []
      }
      marketing_outreach_marks: {
        Row: {
          bought_at: string | null
          contacted_at: string | null
          contacted_by: string | null
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bought_at?: string | null
          contacted_at?: string | null
          contacted_by?: string | null
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          bought_at?: string | null
          contacted_at?: string | null
          contacted_by?: string | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      marketing_sequence_enrollments: {
        Row: {
          completed_at: string | null
          contact_id: string
          created_at: string
          current_step: number
          enrolled_at: string
          id: string
          next_step_at: string | null
          sequence_id: string
          status: Database["public"]["Enums"]["enrollment_status"]
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          contact_id: string
          created_at?: string
          current_step?: number
          enrolled_at?: string
          id?: string
          next_step_at?: string | null
          sequence_id: string
          status?: Database["public"]["Enums"]["enrollment_status"]
        }
        Update: {
          completed_at?: string | null
          contact_id?: string
          created_at?: string
          current_step?: number
          enrolled_at?: string
          id?: string
          next_step_at?: string | null
          sequence_id?: string
          status?: Database["public"]["Enums"]["enrollment_status"]
        }
        Relationships: [
          {
            foreignKeyName: "marketing_sequence_enrollments_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contacts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_sequence_enrollments_sequence_id_fkey"
            columns: ["sequence_id"]
            isOneToOne: false
            referencedRelation: "marketing_sequences"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_sequences: {
        Row: {
          channel: Database["public"]["Enums"]["sequence_channel"]
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean | null
          name: string
          steps: NonNullable<Json>
          trigger_type: Database["public"]["Enums"]["sequence_trigger"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel?: Database["public"]["Enums"]["sequence_channel"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name: string
          steps?: NonNullable<Json>
          trigger_type: Database["public"]["Enums"]["sequence_trigger"]
          updated_at?: string
        }
        Update: {
          channel?: Database["public"]["Enums"]["sequence_channel"]
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean | null
          name?: string
          steps?: NonNullable<Json>
          trigger_type?: Database["public"]["Enums"]["sequence_trigger"]
          updated_at?: string
        }
        Relationships: []
      }
      member_achievements: {
        Row: {
          achievement_name: string
          achievement_type: string
          celebrated_at: string | null
          created_at: string | null
          description: string | null
          earned_at: string | null
          id: string
          member_id: string
          metadata: Json | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_name: string
          achievement_type: string
          celebrated_at?: string | null
          created_at?: string | null
          description?: string | null
          earned_at?: string | null
          id?: string
          member_id: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          achievement_name?: string
          achievement_type?: string
          celebrated_at?: string | null
          created_at?: string | null
          description?: string | null
          earned_at?: string | null
          id?: string
          member_id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_achievements_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_achievements_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_achievements_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_activities: {
        Row: {
          activity_data: NonNullable<Json>
          activity_type: string
          created_at: string
          id: string
          member_id: string
          points_earned: number
        }
        ComputedFields: never
        Insert: {
          activity_data?: NonNullable<Json>
          activity_type: string
          created_at?: string
          id?: string
          member_id: string
          points_earned?: number
        }
        Update: {
          activity_data?: NonNullable<Json>
          activity_type?: string
          created_at?: string
          id?: string
          member_id?: string
          points_earned?: number
        }
        Relationships: [
          {
            foreignKeyName: "member_activities_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_activities_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_activities_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_billing_snapshot: {
        Row: {
          amount_due_cents: number | null
          annual_status: string | null
          annual_subscription_id: string | null
          anomalies: string[]
          cancel_at_period_end: boolean
          canceled_at: string | null
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          collection_paused: boolean
          created_at: string
          dues_status: string | null
          dues_subscription_id: string | null
          effective_status: string | null
          last_failed_amount_cents: number | null
          last_failed_at: string | null
          last_paid_amount_cents: number | null
          last_paid_at: string | null
          member_id: string
          next_billing_at: string | null
          resumes_at: string | null
          stripe_customer_id: string | null
          sync_error: string | null
          synced_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_due_cents?: number | null
          annual_status?: string | null
          annual_subscription_id?: string | null
          anomalies?: string[]
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          collection_paused?: boolean
          created_at?: string
          dues_status?: string | null
          dues_subscription_id?: string | null
          effective_status?: string | null
          last_failed_amount_cents?: number | null
          last_failed_at?: string | null
          last_paid_amount_cents?: number | null
          last_paid_at?: string | null
          member_id: string
          next_billing_at?: string | null
          resumes_at?: string | null
          stripe_customer_id?: string | null
          sync_error?: string | null
          synced_at?: string
          updated_at?: string
        }
        Update: {
          amount_due_cents?: number | null
          annual_status?: string | null
          annual_subscription_id?: string | null
          anomalies?: string[]
          cancel_at_period_end?: boolean
          canceled_at?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          collection_paused?: boolean
          created_at?: string
          dues_status?: string | null
          dues_subscription_id?: string | null
          effective_status?: string | null
          last_failed_amount_cents?: number | null
          last_failed_at?: string | null
          last_paid_amount_cents?: number | null
          last_paid_at?: string | null
          member_id?: string
          next_billing_at?: string | null
          resumes_at?: string | null
          stripe_customer_id?: string | null
          sync_error?: string | null
          synced_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_billing_snapshot_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_billing_snapshot_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_billing_snapshot_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_cancellation_records: {
        Row: {
          contract_balance_cents: number
          created_at: string
          left_on: string | null
          member_id: string
          note: string | null
          outcome: string
          refund_cents: number
          refund_method: string | null
          refunded_on: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          contract_balance_cents?: number
          created_at?: string
          left_on?: string | null
          member_id: string
          note?: string | null
          outcome: string
          refund_cents?: number
          refund_method?: string | null
          refunded_on?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          contract_balance_cents?: number
          created_at?: string
          left_on?: string | null
          member_id?: string
          note?: string | null
          outcome?: string
          refund_cents?: number
          refund_method?: string | null
          refunded_on?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_cancellation_records_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_cancellation_records_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_cancellation_records_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_credits: {
        Row: {
          created_at: string
          credit_type: Database["public"]["Enums"]["credit_type"]
          credits_remaining: number
          credits_total: number
          cycle_end: string
          cycle_start: string
          expires_at: string
          id: string
          member_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_type: Database["public"]["Enums"]["credit_type"]
          credits_remaining: number
          credits_total: number
          cycle_end: string
          cycle_start: string
          expires_at: string
          id?: string
          member_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          credit_type?: Database["public"]["Enums"]["credit_type"]
          credits_remaining?: number
          credits_total?: number
          cycle_end?: string
          cycle_start?: string
          expires_at?: string
          id?: string
          member_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_credits_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_fitness_profiles: {
        Row: {
          available_equipment: string[] | null
          available_time_minutes: number | null
          created_at: string | null
          equipment_ids: string[] | null
          fitness_level: string | null
          id: string
          injuries_limitations: string[] | null
          member_id: string
          primary_goal: string | null
          secondary_goals: string[] | null
          updated_at: string | null
          user_id: string
          workout_preferences: Json | null
        }
        ComputedFields: never
        Insert: {
          available_equipment?: string[] | null
          available_time_minutes?: number | null
          created_at?: string | null
          equipment_ids?: string[] | null
          fitness_level?: string | null
          id?: string
          injuries_limitations?: string[] | null
          member_id: string
          primary_goal?: string | null
          secondary_goals?: string[] | null
          updated_at?: string | null
          user_id: string
          workout_preferences?: Json | null
        }
        Update: {
          available_equipment?: string[] | null
          available_time_minutes?: number | null
          created_at?: string | null
          equipment_ids?: string[] | null
          fitness_level?: string | null
          id?: string
          injuries_limitations?: string[] | null
          member_id?: string
          primary_goal?: string | null
          secondary_goals?: string[] | null
          updated_at?: string | null
          user_id?: string
          workout_preferences?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "member_fitness_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: true
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_freezes: {
        Row: {
          actual_end_date: string | null
          actual_start_date: string | null
          billing_resume_date: string | null
          billing_resume_error: string | null
          created_at: string | null
          duration_months: number
          fee_paid: boolean | null
          freeze_fee_total: number
          freeze_year: number
          id: string
          member_id: string
          reason: string | null
          rejection_reason: string | null
          requested_end_date: string
          requested_start_date: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          stripe_payment_intent_id: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_end_date?: string | null
          actual_start_date?: string | null
          billing_resume_date?: string | null
          billing_resume_error?: string | null
          created_at?: string | null
          duration_months: number
          fee_paid?: boolean | null
          freeze_fee_total?: number
          freeze_year?: number
          id?: string
          member_id: string
          reason?: string | null
          rejection_reason?: string | null
          requested_end_date: string
          requested_start_date: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          actual_end_date?: string | null
          actual_start_date?: string | null
          billing_resume_date?: string | null
          billing_resume_error?: string | null
          created_at?: string | null
          duration_months?: number
          fee_paid?: boolean | null
          freeze_fee_total?: number
          freeze_year?: number
          id?: string
          member_id?: string
          reason?: string | null
          rejection_reason?: string | null
          requested_end_date?: string
          requested_start_date?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_freezes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_freezes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_freezes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_goals: {
        Row: {
          created_at: string | null
          current_value: number | null
          goal_type: string
          id: string
          member_id: string
          start_date: string | null
          status: string | null
          target_date: string | null
          target_value: number
          unit: string | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          current_value?: number | null
          goal_type: string
          id?: string
          member_id: string
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          target_value: number
          unit?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          current_value?: number | null
          goal_type?: string
          id?: string
          member_id?: string
          start_date?: string | null
          status?: string | null
          target_date?: string | null
          target_value?: number
          unit?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_goals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_goals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_goals_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_health_scores: {
        Row: {
          calculated_at: string | null
          components: Json | null
          created_at: string | null
          id: string
          member_id: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          calculated_at?: string | null
          components?: Json | null
          created_at?: string | null
          id?: string
          member_id: string
          score: number
          user_id: string
        }
        Update: {
          calculated_at?: string | null
          components?: Json | null
          created_at?: string | null
          id?: string
          member_id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_health_scores_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_health_scores_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_health_scores_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_link_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          member_id: string
          used_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          member_id: string
          used_at?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          member_id?: string
          used_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_link_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_link_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_link_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_notes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_internal: boolean
          member_id: string
          note_text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_internal?: boolean
          member_id: string
          note_text: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_internal?: boolean
          member_id?: string
          note_text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_notes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_notes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_notes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_perk_deliveries: {
        Row: {
          created_at: string | null
          id: string
          member_id: string | null
          notes: string | null
          perk_type: string
          perk_variant: string | null
          size: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          perk_type: string
          perk_variant?: string | null
          size?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          perk_type?: string
          perk_variant?: string | null
          size?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_perk_deliveries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_perk_deliveries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_perk_deliveries_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_referrals: {
        Row: {
          created_at: string
          id: string
          points_awarded: number
          points_awarded_at: string | null
          referred_email: string
          referred_first_name: string | null
          referred_last_name: string | null
          referred_member_id: string | null
          referring_member_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          points_awarded?: number
          points_awarded_at?: string | null
          referred_email: string
          referred_first_name?: string | null
          referred_last_name?: string | null
          referred_member_id?: string | null
          referring_member_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          points_awarded?: number
          points_awarded_at?: string | null
          referred_email?: string
          referred_first_name?: string | null
          referred_last_name?: string | null
          referred_member_id?: string | null
          referring_member_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_referrals_referred_member_id_fkey"
            columns: ["referred_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_referrals_referred_member_id_fkey"
            columns: ["referred_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_referrals_referred_member_id_fkey"
            columns: ["referred_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_referrals_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_referrals_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_referrals_referring_member_id_fkey"
            columns: ["referring_member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      member_tags: {
        Row: {
          created_at: string
          created_by: string
          id: string
          member_id: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          member_id: string
          tag: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          member_id?: string
          tag?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_tags_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_tags_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_tags_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      members: {
        Row: {
          activated_at: string | null
          activation_deadline: string | null
          activation_email_sent_at: string | null
          agreement_source_application_id: string | null
          agreement_transition_existing: boolean
          annual_fee_paid_at: string | null
          annual_fee_subscription_id: string | null
          approved_at: string | null
          billing_type: string | null
          cancellation_email_sent_at: string | null
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          created_at: string | null
          email: string
          first_name: string
          founding_bag_size: string | null
          founding_perks_delivered_at: string | null
          founding_privileges_granted: boolean | null
          founding_privileges_granted_at: string | null
          founding_sweater_size: string | null
          gender: string | null
          id: string
          is_founding_member: boolean | null
          last_name: string
          locked_start_date: string | null
          member_id: string
          membership_end_date: string | null
          membership_start_date: string
          membership_type: string
          next_annual_fee_date: string | null
          next_billing_date: string | null
          original_tier_at_application: string | null
          payment_past_due: boolean
          payment_past_due_since: string | null
          pending_tier_change: string | null
          pending_tier_change_at: string | null
          pending_tier_change_by: string | null
          phone: string | null
          photo_url: string | null
          records_cancelled_at: string | null
          records_cancelled_by: string | null
          records_cancelled_reason: string | null
          records_collection_status: string | null
          referral_points_balance: number
          referred_by_code: string | null
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_status: string | null
          tier_change_used: boolean | null
          tier_change_used_at: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          activation_deadline?: string | null
          activation_email_sent_at?: string | null
          agreement_source_application_id?: string | null
          agreement_transition_existing?: boolean
          annual_fee_paid_at?: string | null
          annual_fee_subscription_id?: string | null
          approved_at?: string | null
          billing_type?: string | null
          cancellation_email_sent_at?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          created_at?: string | null
          email: string
          first_name: string
          founding_bag_size?: string | null
          founding_perks_delivered_at?: string | null
          founding_privileges_granted?: boolean | null
          founding_privileges_granted_at?: string | null
          founding_sweater_size?: string | null
          gender?: string | null
          id?: string
          is_founding_member?: boolean | null
          last_name: string
          locked_start_date?: string | null
          member_id: string
          membership_end_date?: string | null
          membership_start_date?: string
          membership_type?: string
          next_annual_fee_date?: string | null
          next_billing_date?: string | null
          original_tier_at_application?: string | null
          payment_past_due?: boolean
          payment_past_due_since?: string | null
          pending_tier_change?: string | null
          pending_tier_change_at?: string | null
          pending_tier_change_by?: string | null
          phone?: string | null
          photo_url?: string | null
          records_cancelled_at?: string | null
          records_cancelled_by?: string | null
          records_cancelled_reason?: string | null
          records_collection_status?: string | null
          referral_points_balance?: number
          referred_by_code?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          tier_change_used?: boolean | null
          tier_change_used_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          activated_at?: string | null
          activation_deadline?: string | null
          activation_email_sent_at?: string | null
          agreement_source_application_id?: string | null
          agreement_transition_existing?: boolean
          annual_fee_paid_at?: string | null
          annual_fee_subscription_id?: string | null
          approved_at?: string | null
          billing_type?: string | null
          cancellation_email_sent_at?: string | null
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          created_at?: string | null
          email?: string
          first_name?: string
          founding_bag_size?: string | null
          founding_perks_delivered_at?: string | null
          founding_privileges_granted?: boolean | null
          founding_privileges_granted_at?: string | null
          founding_sweater_size?: string | null
          gender?: string | null
          id?: string
          is_founding_member?: boolean | null
          last_name?: string
          locked_start_date?: string | null
          member_id?: string
          membership_end_date?: string | null
          membership_start_date?: string
          membership_type?: string
          next_annual_fee_date?: string | null
          next_billing_date?: string | null
          original_tier_at_application?: string | null
          payment_past_due?: boolean
          payment_past_due_since?: string | null
          pending_tier_change?: string | null
          pending_tier_change_at?: string | null
          pending_tier_change_by?: string | null
          phone?: string | null
          photo_url?: string | null
          records_cancelled_at?: string | null
          records_cancelled_by?: string | null
          records_cancelled_reason?: string | null
          records_collection_status?: string | null
          referral_points_balance?: number
          referred_by_code?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_status?: string | null
          tier_change_used?: boolean | null
          tier_change_used_at?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "members_agreement_source_application_id_fkey"
            columns: ["agreement_source_application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_agreement_acceptances: {
        Row: {
          acknowledgment_text: string | null
          application_id: string | null
          document_sha256: string | null
          document_url: string | null
          id: string
          initials: Json | null
          member_id: string | null
          recorded_at: string
          signature: string | null
          signature_mode: string | null
          signed_at: string | null
          source: string
          term_due_on: string | null
          user_id: string | null
          version_id: string | null
        }
        ComputedFields: never
        Insert: {
          acknowledgment_text?: string | null
          application_id?: string | null
          document_sha256?: string | null
          document_url?: string | null
          id?: string
          initials?: Json | null
          member_id?: string | null
          recorded_at?: string
          signature?: string | null
          signature_mode?: string | null
          signed_at?: string | null
          source: string
          term_due_on?: string | null
          user_id?: string | null
          version_id?: string | null
        }
        Update: {
          acknowledgment_text?: string | null
          application_id?: string | null
          document_sha256?: string | null
          document_url?: string | null
          id?: string
          initials?: Json | null
          member_id?: string | null
          recorded_at?: string
          signature?: string | null
          signature_mode?: string | null
          signed_at?: string | null
          source?: string
          term_due_on?: string | null
          user_id?: string | null
          version_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "membership_agreement_acceptances_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "membership_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_agreement_acceptances_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_agreement_acceptances_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_agreement_acceptances_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_agreement_acceptances_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "membership_agreement_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_agreement_versions: {
        Row: {
          document_sha256: string
          document_url: string
          id: string
          introduced_at: string
          is_current: boolean
          label: string
        }
        ComputedFields: never
        Insert: {
          document_sha256: string
          document_url: string
          id?: string
          introduced_at?: string
          is_current?: boolean
          label: string
        }
        Update: {
          document_sha256?: string
          document_url?: string
          id?: string
          introduced_at?: string
          is_current?: boolean
          label?: string
        }
        Relationships: []
      }
      membership_application_settings: {
        Row: {
          applications_open: boolean
          id: boolean
          invite_reminder_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          applications_open?: boolean
          id?: boolean
          invite_reminder_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          applications_open?: boolean
          id?: boolean
          invite_reminder_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      membership_applications: {
        Row: {
          ack_card_on_file: boolean
          ack_final_readiness: boolean
          ack_initiation_fee: boolean
          address: string
          annual_fee_status: string
          application_signing: Json | null
          auth_acknowledgment: boolean
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          city: string
          country: string
          created_at: string
          credit_card_auth: boolean
          date_of_birth: string
          email: string
          first_name: string
          founding_member: string
          full_name: string
          gender: string
          holistic_wellness: string | null
          id: string
          interest_invite_token: string | null
          last_name: string
          liability_waiver_signed: boolean | null
          lifestyle_integration: string | null
          membership_agreement_signed: boolean
          membership_plan: string
          motivations: string[] | null
          notes: string | null
          one_year_commitment: boolean
          other_goals: string | null
          other_motivation: string | null
          other_services: string | null
          payment_info_provided: boolean
          payment_link_sent_at: string | null
          phone: string
          previous_member: string | null
          previous_versions: NonNullable<Json>
          reapplied_at: string | null
          referred_by_member: string | null
          services_interested: string[]
          skip_tour_activate_immediately: boolean | null
          state: string
          status: string
          stripe_customer_id: string | null
          submission_confirmation: boolean
          updated_at: string
          user_id: string | null
          wellness_goals: string[]
          zip_code: string
        }
        ComputedFields: never
        Insert: {
          ack_card_on_file?: boolean
          ack_final_readiness?: boolean
          ack_initiation_fee?: boolean
          address: string
          annual_fee_status?: string
          application_signing?: Json | null
          auth_acknowledgment?: boolean
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          city: string
          country?: string
          created_at?: string
          credit_card_auth?: boolean
          date_of_birth: string
          email: string
          first_name: string
          founding_member: string
          full_name: string
          gender: string
          holistic_wellness?: string | null
          id?: string
          interest_invite_token?: string | null
          last_name: string
          liability_waiver_signed?: boolean | null
          lifestyle_integration?: string | null
          membership_agreement_signed?: boolean
          membership_plan: string
          motivations?: string[] | null
          notes?: string | null
          one_year_commitment?: boolean
          other_goals?: string | null
          other_motivation?: string | null
          other_services?: string | null
          payment_info_provided?: boolean
          payment_link_sent_at?: string | null
          phone: string
          previous_member?: string | null
          previous_versions?: NonNullable<Json>
          reapplied_at?: string | null
          referred_by_member?: string | null
          services_interested?: string[]
          skip_tour_activate_immediately?: boolean | null
          state: string
          status?: string
          stripe_customer_id?: string | null
          submission_confirmation?: boolean
          updated_at?: string
          user_id?: string | null
          wellness_goals?: string[]
          zip_code: string
        }
        Update: {
          ack_card_on_file?: boolean
          ack_final_readiness?: boolean
          ack_initiation_fee?: boolean
          address?: string
          annual_fee_status?: string
          application_signing?: Json | null
          auth_acknowledgment?: boolean
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          city?: string
          country?: string
          created_at?: string
          credit_card_auth?: boolean
          date_of_birth?: string
          email?: string
          first_name?: string
          founding_member?: string
          full_name?: string
          gender?: string
          holistic_wellness?: string | null
          id?: string
          interest_invite_token?: string | null
          last_name?: string
          liability_waiver_signed?: boolean | null
          lifestyle_integration?: string | null
          membership_agreement_signed?: boolean
          membership_plan?: string
          motivations?: string[] | null
          notes?: string | null
          one_year_commitment?: boolean
          other_goals?: string | null
          other_motivation?: string | null
          other_services?: string | null
          payment_info_provided?: boolean
          payment_link_sent_at?: string | null
          phone?: string
          previous_member?: string | null
          previous_versions?: NonNullable<Json>
          reapplied_at?: string | null
          referred_by_member?: string | null
          services_interested?: string[]
          skip_tour_activate_immediately?: boolean | null
          state?: string
          status?: string
          stripe_customer_id?: string | null
          submission_confirmation?: boolean
          updated_at?: string
          user_id?: string | null
          wellness_goals?: string[]
          zip_code?: string
        }
        Relationships: []
      }
      membership_interest: {
        Row: {
          application_id: string | null
          applied_at: string | null
          created_at: string
          declined_at: string | null
          declined_by: string | null
          email: string
          first_name: string
          id: string
          invite_email_id: string | null
          invite_email_status: string | null
          invite_opened_at: string | null
          invite_send_count: number
          invite_sent_at: string | null
          invite_sent_by: string | null
          invite_token: string | null
          invited_at: string | null
          invited_by: string | null
          last_name: string
          later_submissions: NonNullable<Json>
          membership_tier: string | null
          note: string | null
          phone: string | null
          referral_code: string | null
          referred_by_member: string | null
          reminder_due_at: string | null
          reminder_email_id: string | null
          reminder_sent_at: string | null
          sex: string | null
          staff_notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          applied_at?: string | null
          created_at?: string
          declined_at?: string | null
          declined_by?: string | null
          email: string
          first_name: string
          id?: string
          invite_email_id?: string | null
          invite_email_status?: string | null
          invite_opened_at?: string | null
          invite_send_count?: number
          invite_sent_at?: string | null
          invite_sent_by?: string | null
          invite_token?: string | null
          invited_at?: string | null
          invited_by?: string | null
          last_name: string
          later_submissions?: NonNullable<Json>
          membership_tier?: string | null
          note?: string | null
          phone?: string | null
          referral_code?: string | null
          referred_by_member?: string | null
          reminder_due_at?: string | null
          reminder_email_id?: string | null
          reminder_sent_at?: string | null
          sex?: string | null
          staff_notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          applied_at?: string | null
          created_at?: string
          declined_at?: string | null
          declined_by?: string | null
          email?: string
          first_name?: string
          id?: string
          invite_email_id?: string | null
          invite_email_status?: string | null
          invite_opened_at?: string | null
          invite_send_count?: number
          invite_sent_at?: string | null
          invite_sent_by?: string | null
          invite_token?: string | null
          invited_at?: string | null
          invited_by?: string | null
          last_name?: string
          later_submissions?: NonNullable<Json>
          membership_tier?: string | null
          note?: string | null
          phone?: string | null
          referral_code?: string | null
          referred_by_member?: string | null
          reminder_due_at?: string | null
          reminder_email_id?: string | null
          reminder_sent_at?: string | null
          sex?: string | null
          staff_notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      merch_inventory: {
        Row: {
          color: string
          id: string
          product_id: string
          quantity: number | null
          size: string
        }
        ComputedFields: never
        Insert: {
          color: string
          id?: string
          product_id: string
          quantity?: number | null
          size: string
        }
        Update: {
          color?: string
          id?: string
          product_id?: string
          quantity?: number | null
          size?: string
        }
        Relationships: [
          {
            foreignKeyName: "merch_inventory_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "merch_products"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_orders: {
        Row: {
          created_at: string | null
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          id: string
          is_preorder: boolean | null
          member_id: string | null
          notes: string | null
          order_items: NonNullable<Json>
          payment_method: string | null
          status: string | null
          stripe_payment_intent_id: string | null
          total_amount: number
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          is_preorder?: boolean | null
          member_id?: string | null
          notes?: string | null
          order_items?: NonNullable<Json>
          payment_method?: string | null
          status?: string | null
          stripe_payment_intent_id?: string | null
          total_amount?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string | null
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          id?: string
          is_preorder?: boolean | null
          member_id?: string | null
          notes?: string | null
          order_items?: NonNullable<Json>
          payment_method?: string | null
          status?: string | null
          stripe_payment_intent_id?: string | null
          total_amount?: number
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "merch_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "merch_orders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      merch_products: {
        Row: {
          allow_preorder: boolean | null
          category: string | null
          colors: string[] | null
          created_at: string | null
          created_by: string | null
          description: string | null
          display_order: number | null
          id: string
          image_urls: string[] | null
          is_active: boolean | null
          name: string
          price: number
          sizes: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          allow_preorder?: boolean | null
          category?: string | null
          colors?: string[] | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          name: string
          price: number
          sizes?: string[] | null
          updated_at?: string | null
        }
        Update: {
          allow_preorder?: boolean | null
          category?: string | null
          colors?: string[] | null
          created_at?: string | null
          created_by?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean | null
          name?: string
          price?: number
          sizes?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      monthly_credit_grants: {
        Row: {
          amount: number
          created_at: string
          credit_type: Database["public"]["Enums"]["credit_type"]
          cycle_end: string
          cycle_start: string
          expires_at: string
          id: string
          member_credit_id: string | null
          member_id: string
          metadata: NonNullable<Json>
          source: string
          stripe_invoice_id: string
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          credit_type: Database["public"]["Enums"]["credit_type"]
          cycle_end: string
          cycle_start: string
          expires_at: string
          id?: string
          member_credit_id?: string | null
          member_id: string
          metadata?: NonNullable<Json>
          source?: string
          stripe_invoice_id: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          credit_type?: Database["public"]["Enums"]["credit_type"]
          cycle_end?: string
          cycle_start?: string
          expires_at?: string
          id?: string
          member_credit_id?: string | null
          member_id?: string
          metadata?: NonNullable<Json>
          source?: string
          stripe_invoice_id?: string
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "monthly_credit_grants_member_credit_id_fkey"
            columns: ["member_credit_id"]
            isOneToOne: false
            referencedRelation: "member_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_credit_grants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_credit_grants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "monthly_credit_grants_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      mothers_day_voucher_emails: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          kind: string
          recipient_email: string
          resend_id: string | null
          status: string
          triggered_by: string | null
          voucher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          kind: string
          recipient_email: string
          resend_id?: string | null
          status: string
          triggered_by?: string | null
          voucher_id: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          kind?: string
          recipient_email?: string
          resend_id?: string | null
          status?: string
          triggered_by?: string | null
          voucher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mothers_day_voucher_emails_voucher_id_fkey"
            columns: ["voucher_id"]
            isOneToOne: false
            referencedRelation: "mothers_day_vouchers"
            referencedColumns: ["id"]
          },
        ]
      }
      mothers_day_vouchers: {
        Row: {
          admin_notes: string | null
          amount_paid_cents: number
          base_amount_cents: number
          buyer_email: string
          buyer_first_name: string | null
          buyer_gender: string | null
          buyer_last_name: string | null
          buyer_name: string
          buyer_phone: string | null
          buyer_user_id: string | null
          code: string
          created_at: string
          expires_at: string
          gift_message: string | null
          id: string
          last_reminder_sent_at: string | null
          massage_choice: string | null
          massage_duration: number
          notes: string | null
          payment_method: string
          processing_fee_cents: number
          purchased_at: string
          recipient_email: string | null
          recipient_first_name: string | null
          recipient_gender: string | null
          recipient_last_name: string | null
          recipient_name: string | null
          recipient_phone: string | null
          recipient_user_id: string | null
          redeemed_appointment_id: string | null
          redeemed_at: string | null
          redeemed_by_user_id: string | null
          sold_by_admin_id: string | null
          sold_in_house: boolean
          status: Database["public"]["Enums"]["mothers_day_voucher_status"]
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          amount_paid_cents?: number
          base_amount_cents?: number
          buyer_email: string
          buyer_first_name?: string | null
          buyer_gender?: string | null
          buyer_last_name?: string | null
          buyer_name: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          code?: string
          created_at?: string
          expires_at?: string
          gift_message?: string | null
          id?: string
          last_reminder_sent_at?: string | null
          massage_choice?: string | null
          massage_duration: number
          notes?: string | null
          payment_method?: string
          processing_fee_cents?: number
          purchased_at?: string
          recipient_email?: string | null
          recipient_first_name?: string | null
          recipient_gender?: string | null
          recipient_last_name?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          recipient_user_id?: string | null
          redeemed_appointment_id?: string | null
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          sold_by_admin_id?: string | null
          sold_in_house?: boolean
          status?: Database["public"]["Enums"]["mothers_day_voucher_status"]
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          amount_paid_cents?: number
          base_amount_cents?: number
          buyer_email?: string
          buyer_first_name?: string | null
          buyer_gender?: string | null
          buyer_last_name?: string | null
          buyer_name?: string
          buyer_phone?: string | null
          buyer_user_id?: string | null
          code?: string
          created_at?: string
          expires_at?: string
          gift_message?: string | null
          id?: string
          last_reminder_sent_at?: string | null
          massage_choice?: string | null
          massage_duration?: number
          notes?: string | null
          payment_method?: string
          processing_fee_cents?: number
          purchased_at?: string
          recipient_email?: string | null
          recipient_first_name?: string | null
          recipient_gender?: string | null
          recipient_last_name?: string | null
          recipient_name?: string | null
          recipient_phone?: string | null
          recipient_user_id?: string | null
          redeemed_appointment_id?: string | null
          redeemed_at?: string | null
          redeemed_by_user_id?: string | null
          sold_by_admin_id?: string | null
          sold_in_house?: boolean
          status?: Database["public"]["Enums"]["mothers_day_voucher_status"]
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      non_member_profiles: {
        Row: {
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          class_package_agreement_signed: boolean
          class_package_agreement_signed_at: string | null
          created_at: string
          email: string | null
          first_name: string | null
          guest_pass_agreement_signed: boolean
          guest_pass_agreement_signed_at: string | null
          id: string
          last_name: string | null
          merged_into_user_id: string | null
          phone: string | null
          single_class_pass_agreement_signed: boolean
          single_class_pass_agreement_signed_at: string | null
          sms_opt_in: boolean
          sms_opt_in_at: string | null
          sms_opt_in_source: string | null
          sms_opt_out_at: string | null
          sms_opt_out_source: string | null
          stripe_customer_id: string | null
          updated_at: string
          user_id: string
          waiver_signed: boolean
          waiver_signed_at: string | null
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          class_package_agreement_signed?: boolean
          class_package_agreement_signed_at?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          guest_pass_agreement_signed?: boolean
          guest_pass_agreement_signed_at?: string | null
          id?: string
          last_name?: string | null
          merged_into_user_id?: string | null
          phone?: string | null
          single_class_pass_agreement_signed?: boolean
          single_class_pass_agreement_signed_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id: string
          waiver_signed?: boolean
          waiver_signed_at?: string | null
        }
        Update: {
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          class_package_agreement_signed?: boolean
          class_package_agreement_signed_at?: string | null
          created_at?: string
          email?: string | null
          first_name?: string | null
          guest_pass_agreement_signed?: boolean
          guest_pass_agreement_signed_at?: string | null
          id?: string
          last_name?: string | null
          merged_into_user_id?: string | null
          phone?: string | null
          single_class_pass_agreement_signed?: boolean
          single_class_pass_agreement_signed_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
          user_id?: string
          waiver_signed?: boolean
          waiver_signed_at?: string | null
        }
        Relationships: []
      }
      operations_actions: {
        Row: {
          action_kind: string
          id: string
          initials: string
          note: string | null
          recorded_at: string
          round_id: string
          staff_name: string | null
          staff_user_id: string | null
          status: string
          submitted_by: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          action_kind?: string
          id?: string
          initials: string
          note?: string | null
          recorded_at?: string
          round_id: string
          staff_name?: string | null
          staff_user_id?: string | null
          status: string
          submitted_by: string
          task_id: string
        }
        Update: {
          action_kind?: string
          id?: string
          initials?: string
          note?: string | null
          recorded_at?: string
          round_id?: string
          staff_name?: string | null
          staff_user_id?: string | null
          status?: string
          submitted_by?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_actions_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "operations_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_actions_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "operations_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_inspections: {
        Row: {
          id: string
          inspector_id: string
          inspector_name: string | null
          note: string
          outcome: string
          recorded_at: string
          task_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          inspector_id: string
          inspector_name?: string | null
          note: string
          outcome: string
          recorded_at?: string
          task_id: string
        }
        Update: {
          id?: string
          inspector_id?: string
          inspector_name?: string | null
          note?: string
          outcome?: string
          recorded_at?: string
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_inspections_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "operations_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_rounds: {
        Row: {
          appointment_id: string | null
          completed_at: string | null
          due_at: string
          has_deadline: boolean
          id: string
          kind: string
          label: string
          round_number: number
          shift_id: string
          started_at: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          completed_at?: string | null
          due_at: string
          has_deadline?: boolean
          id?: string
          kind: string
          label: string
          round_number?: number
          shift_id: string
          started_at?: string | null
        }
        Update: {
          appointment_id?: string | null
          completed_at?: string | null
          due_at?: string
          has_deadline?: boolean
          id?: string
          kind?: string
          label?: string
          round_number?: number
          shift_id?: string
          started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "operations_rounds_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_rounds_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "operations_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_shifts: {
        Row: {
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          operation_date: string
          shift_kind: string
          starts_at: string
          timing_configured: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          operation_date: string
          shift_kind: string
          starts_at: string
          timing_configured?: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          operation_date?: string
          shift_kind?: string
          starts_at?: string
          timing_configured?: boolean
        }
        Relationships: []
      }
      operations_tasks: {
        Row: {
          area: string
          completed_at: string | null
          department: string
          id: string
          initials: string | null
          issue_note: string | null
          label: string
          round_id: string
          sort_order: number
          staff_name: string | null
          staff_user_id: string | null
          status: string
          template_id: string
          version: number
        }
        ComputedFields: never
        Insert: {
          area: string
          completed_at?: string | null
          department: string
          id?: string
          initials?: string | null
          issue_note?: string | null
          label: string
          round_id: string
          sort_order?: number
          staff_name?: string | null
          staff_user_id?: string | null
          status?: string
          template_id: string
          version?: number
        }
        Update: {
          area?: string
          completed_at?: string | null
          department?: string
          id?: string
          initials?: string | null
          issue_note?: string | null
          label?: string
          round_id?: string
          sort_order?: number
          staff_name?: string | null
          staff_user_id?: string | null
          status?: string
          template_id?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "operations_tasks_round_id_fkey"
            columns: ["round_id"]
            isOneToOne: false
            referencedRelation: "operations_rounds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "operations_tasks_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "operations_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_templates: {
        Row: {
          active: boolean
          area: string
          created_at: string
          created_by: string | null
          department: string
          frequency: string
          id: string
          label: string
          replaces_id: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          area: string
          created_at?: string
          created_by?: string | null
          department: string
          frequency?: string
          id?: string
          label: string
          replaces_id?: string | null
          sort_order?: number
        }
        Update: {
          active?: boolean
          area?: string
          created_at?: string
          created_by?: string | null
          department?: string
          frequency?: string
          id?: string
          label?: string
          replaces_id?: string | null
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "operations_templates_replaces_id_fkey"
            columns: ["replaces_id"]
            isOneToOne: false
            referencedRelation: "operations_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      operations_timetables: {
        Row: {
          end_time: string | null
          round_times: string[] | null
          shift_kind: string
          start_time: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          end_time?: string | null
          round_times?: string[] | null
          shift_kind: string
          start_time?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          end_time?: string | null
          round_times?: string[] | null
          shift_kind?: string
          start_time?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payment_attempts: {
        Row: {
          amount: number
          attempt_number: number | null
          created_at: string | null
          currency: string | null
          decline_code: string | null
          decline_reason: string | null
          dispute_id: string | null
          dispute_reason: string | null
          dispute_status: string | null
          disputed_at: string | null
          failed_at: string | null
          failure_code: string | null
          failure_message: string | null
          id: string
          invoice_id: string | null
          invoice_number: string | null
          member_id: string | null
          metadata: Json | null
          next_retry_at: string | null
          non_member_profile_id: string | null
          payment_method_id: string | null
          payment_method_type: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          retry_attempted: boolean | null
          status: string
          stripe_charge_id: string | null
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          succeeded_at: string | null
          superseded_at: string | null
          superseded_by_attempt_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          attempt_number?: number | null
          created_at?: string | null
          currency?: string | null
          decline_code?: string | null
          decline_reason?: string | null
          dispute_id?: string | null
          dispute_reason?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          member_id?: string | null
          metadata?: Json | null
          next_retry_at?: string | null
          non_member_profile_id?: string | null
          payment_method_id?: string | null
          payment_method_type?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          retry_attempted?: boolean | null
          status: string
          stripe_charge_id?: string | null
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          succeeded_at?: string | null
          superseded_at?: string | null
          superseded_by_attempt_id?: string | null
        }
        Update: {
          amount?: number
          attempt_number?: number | null
          created_at?: string | null
          currency?: string | null
          decline_code?: string | null
          decline_reason?: string | null
          dispute_id?: string | null
          dispute_reason?: string | null
          dispute_status?: string | null
          disputed_at?: string | null
          failed_at?: string | null
          failure_code?: string | null
          failure_message?: string | null
          id?: string
          invoice_id?: string | null
          invoice_number?: string | null
          member_id?: string | null
          metadata?: Json | null
          next_retry_at?: string | null
          non_member_profile_id?: string | null
          payment_method_id?: string | null
          payment_method_type?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          retry_attempted?: boolean | null
          status?: string
          stripe_charge_id?: string | null
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          succeeded_at?: string | null
          superseded_at?: string | null
          superseded_by_attempt_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_non_member_profile_id_fkey"
            columns: ["non_member_profile_id"]
            isOneToOne: false
            referencedRelation: "non_member_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_superseded_by_attempt_id_fkey"
            columns: ["superseded_by_attempt_id"]
            isOneToOne: false
            referencedRelation: "payment_attempts"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_dunning_state: {
        Row: {
          abandoned_at: string | null
          amount_cents: number
          created_at: string
          currency: string
          emails_sent: NonNullable<Json>
          failure_code: string | null
          failure_reason: string | null
          first_failed_at: string
          id: string
          last_retry_at: string | null
          member_id: string | null
          metadata: NonNullable<Json>
          next_email_day: number | null
          next_email_due_at: string | null
          pt_invoice_id: string | null
          pt_pass_id: string | null
          recovered_at: string | null
          retry_count: number
          service_type: string
          status: string
          stripe_customer_id: string | null
          stripe_invoice_id: string
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abandoned_at?: string | null
          amount_cents?: number
          created_at?: string
          currency?: string
          emails_sent?: NonNullable<Json>
          failure_code?: string | null
          failure_reason?: string | null
          first_failed_at?: string
          id?: string
          last_retry_at?: string | null
          member_id?: string | null
          metadata?: NonNullable<Json>
          next_email_day?: number | null
          next_email_due_at?: string | null
          pt_invoice_id?: string | null
          pt_pass_id?: string | null
          recovered_at?: string | null
          retry_count?: number
          service_type?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_invoice_id: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          abandoned_at?: string | null
          amount_cents?: number
          created_at?: string
          currency?: string
          emails_sent?: NonNullable<Json>
          failure_code?: string | null
          failure_reason?: string | null
          first_failed_at?: string
          id?: string
          last_retry_at?: string | null
          member_id?: string | null
          metadata?: NonNullable<Json>
          next_email_day?: number | null
          next_email_due_at?: string | null
          pt_invoice_id?: string | null
          pt_pass_id?: string | null
          recovered_at?: string | null
          retry_count?: number
          service_type?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_invoice_id?: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_dunning_state_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_dunning_state_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_dunning_state_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history_cleanup_backup: {
        Row: {
          id: string
          original_row: NonNullable<Json>
          reason: string
          removed_at: string
          removed_by: string | null
          run_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          original_row: NonNullable<Json>
          reason: string
          removed_at?: string
          removed_by?: string | null
          run_id?: string | null
        }
        Update: {
          id?: string
          original_row?: NonNullable<Json>
          reason?: string
          removed_at?: string
          removed_by?: string | null
          run_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_cleanup_backup_run_id_fkey"
            columns: ["run_id"]
            isOneToOne: false
            referencedRelation: "billing_reconciliation_runs"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method_updates: {
        Row: {
          card_brand: string | null
          card_exp_month: number | null
          card_exp_year: number | null
          card_last4: string | null
          created_at: string | null
          event_type: string
          id: string
          is_default: boolean | null
          member_id: string | null
          payment_method_id: string | null
        }
        ComputedFields: never
        Insert: {
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          created_at?: string | null
          event_type: string
          id?: string
          is_default?: boolean | null
          member_id?: string | null
          payment_method_id?: string | null
        }
        Update: {
          card_brand?: string | null
          card_exp_month?: number | null
          card_exp_year?: number | null
          card_last4?: string | null
          created_at?: string | null
          event_type?: string
          id?: string
          is_default?: boolean | null
          member_id?: string | null
          payment_method_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_method_updates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_method_updates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_method_updates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_reconciliations: {
        Row: {
          action: string
          amount_cents: number | null
          class_pass_id: string | null
          created_at: string
          customer_email: string | null
          detail: Json | null
          id: string
          product_kind: string
          stripe_payment_intent_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          amount_cents?: number | null
          class_pass_id?: string | null
          created_at?: string
          customer_email?: string | null
          detail?: Json | null
          id?: string
          product_kind: string
          stripe_payment_intent_id: string
          user_id?: string | null
        }
        Update: {
          action?: string
          amount_cents?: number | null
          class_pass_id?: string | null
          created_at?: string
          customer_email?: string | null
          detail?: Json | null
          id?: string
          product_kind?: string
          stripe_payment_intent_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_reconciliations_class_pass_id_fkey"
            columns: ["class_pass_id"]
            isOneToOne: false
            referencedRelation: "class_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_renewal_reminders: {
        Row: {
          charge_date: string
          created_at: string
          id: string
          idempotency_key: string
          member_id: string
          reminder_type: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          charge_date: string
          created_at?: string
          id?: string
          idempotency_key: string
          member_id: string
          reminder_type: string
          sent_at?: string
        }
        Update: {
          charge_date?: string
          created_at?: string
          id?: string
          idempotency_key?: string
          member_id?: string
          reminder_type?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_renewal_reminders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_renewal_reminders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_renewal_reminders_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_tracking_health_log: {
        Row: {
          alert_sent: boolean
          checked_at: string
          created_at: string
          db_failed_count: number
          db_succeeded_count: number
          drift: number
          id: string
          notes: string | null
          stripe_failed_count: number
          stripe_succeeded_count: number
          window_end: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          alert_sent?: boolean
          checked_at?: string
          created_at?: string
          db_failed_count?: number
          db_succeeded_count?: number
          drift?: number
          id?: string
          notes?: string | null
          stripe_failed_count?: number
          stripe_succeeded_count?: number
          window_end: string
          window_start: string
        }
        Update: {
          alert_sent?: boolean
          checked_at?: string
          created_at?: string
          db_failed_count?: number
          db_succeeded_count?: number
          drift?: number
          id?: string
          notes?: string | null
          stripe_failed_count?: number
          stripe_succeeded_count?: number
          window_end?: string
          window_start?: string
        }
        Relationships: []
      }
      payroll_pay_settings: {
        Row: {
          gusto_employee_id: string | null
          per_pt_session: number | null
          person_key: string
          spa_commission_pct: number | null
          spa_service_rate: number | null
          spa_turnover_rate: number | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          gusto_employee_id?: string | null
          per_pt_session?: number | null
          person_key: string
          spa_commission_pct?: number | null
          spa_service_rate?: number | null
          spa_turnover_rate?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          gusto_employee_id?: string | null
          per_pt_session?: number | null
          person_key?: string
          spa_commission_pct?: number | null
          spa_service_rate?: number | null
          spa_turnover_rate?: number | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      payroll_periods: {
        Row: {
          approved_at: string
          approved_by: string
          end_date: string
          gusto_payroll_id: string | null
          id: string
          sent_at: string | null
          snapshot: NonNullable<Json>
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string
          approved_by: string
          end_date: string
          gusto_payroll_id?: string | null
          id?: string
          sent_at?: string | null
          snapshot: NonNullable<Json>
          start_date: string
          status?: string
        }
        Update: {
          approved_at?: string
          approved_by?: string
          end_date?: string
          gusto_payroll_id?: string | null
          id?: string
          sent_at?: string | null
          snapshot?: NonNullable<Json>
          start_date?: string
          status?: string
        }
        Relationships: []
      }
      pending_class_pass_checkouts: {
        Row: {
          amount_cents: number | null
          category: string | null
          completed_at: string | null
          created_at: string
          email: string
          gift_recipient_email: string | null
          gift_recipient_name: string | null
          id: string
          is_gift: boolean
          is_member: boolean
          last_reminder_sent_at: string | null
          metadata: Json | null
          name: string | null
          pass_type: string | null
          product_kind: string
          reminders_sent: number
          status: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents?: number | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          email: string
          gift_recipient_email?: string | null
          gift_recipient_name?: string | null
          id?: string
          is_gift?: boolean
          is_member?: boolean
          last_reminder_sent_at?: string | null
          metadata?: Json | null
          name?: string | null
          pass_type?: string | null
          product_kind: string
          reminders_sent?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number | null
          category?: string | null
          completed_at?: string | null
          created_at?: string
          email?: string
          gift_recipient_email?: string | null
          gift_recipient_name?: string | null
          id?: string
          is_gift?: boolean
          is_member?: boolean
          last_reminder_sent_at?: string | null
          metadata?: Json | null
          name?: string | null
          pass_type?: string | null
          product_kind?: string
          reminders_sent?: number
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      pending_non_member_imports: {
        Row: {
          classes_total: number
          created_at: string
          created_by: string | null
          email: string
          email_sent_at: string | null
          expiration_days: number
          first_name: string | null
          fulfilled_at: string | null
          fulfilled_user_id: string | null
          id: string
          last_name: string | null
          pass_category: Database["public"]["Enums"]["class_category"]
          pass_type: string
          phone: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          classes_total?: number
          created_at?: string
          created_by?: string | null
          email: string
          email_sent_at?: string | null
          expiration_days?: number
          first_name?: string | null
          fulfilled_at?: string | null
          fulfilled_user_id?: string | null
          id?: string
          last_name?: string | null
          pass_category?: Database["public"]["Enums"]["class_category"]
          pass_type?: string
          phone?: string | null
          status?: string
        }
        Update: {
          classes_total?: number
          created_at?: string
          created_by?: string | null
          email?: string
          email_sent_at?: string | null
          expiration_days?: number
          first_name?: string | null
          fulfilled_at?: string | null
          fulfilled_user_id?: string | null
          id?: string
          last_name?: string | null
          pass_category?: Database["public"]["Enums"]["class_category"]
          pass_type?: string
          phone?: string | null
          status?: string
        }
        Relationships: []
      }
      phone_message_updates: {
        Row: {
          action_taken: string | null
          id: string
          message_id: string
          recorded_at: string
          routed_to: string | null
          staff_name: string
          status: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          id?: string
          message_id: string
          recorded_at?: string
          routed_to?: string | null
          staff_name: string
          status: string
          submitted_by?: string | null
        }
        Update: {
          action_taken?: string | null
          id?: string
          message_id?: string
          recorded_at?: string
          routed_to?: string | null
          staff_name?: string
          status?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_message_updates_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "phone_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      phone_messages: {
        Row: {
          action_taken: string | null
          call_at: string
          callback_number: string | null
          caller_name: string
          created_at: string
          email: string | null
          id: string
          is_pending: boolean | null
          reason: string
          requested: string | null
          routed_to: string | null
          staff_name: string
          status: string
          submitted_by: string | null
          updated_at: string
          urgency: string | null
        }
        ComputedFields: never
        Insert: {
          action_taken?: string | null
          call_at?: string
          callback_number?: string | null
          caller_name: string
          created_at?: string
          email?: string | null
          id?: string
          is_pending?: never
          reason: string
          requested?: string | null
          routed_to?: string | null
          staff_name: string
          status: string
          submitted_by?: string | null
          updated_at?: string
          urgency?: string | null
        }
        Update: {
          action_taken?: string | null
          call_at?: string
          callback_number?: string | null
          caller_name?: string
          created_at?: string
          email?: string | null
          id?: string
          is_pending?: never
          reason?: string
          requested?: string | null
          routed_to?: string | null
          staff_name?: string
          status?: string
          submitted_by?: string | null
          updated_at?: string
          urgency?: string | null
        }
        Relationships: []
      }
      private_event_activity: {
        Row: {
          actor_id: string | null
          created_at: string
          event_id: string
          id: string
          kind: string
          message: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          event_id: string
          id?: string
          kind: string
          message: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          event_id?: string
          id?: string
          kind?: string
          message?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_event_activity_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      private_event_blocks: {
        Row: {
          block_date: string
          created_at: string
          end_time: string
          event_id: string
          id: string
          spa_room_id: string | null
          space: string | null
          start_time: string
        }
        ComputedFields: never
        Insert: {
          block_date: string
          created_at?: string
          end_time: string
          event_id: string
          id?: string
          spa_room_id?: string | null
          space?: string | null
          start_time: string
        }
        Update: {
          block_date?: string
          created_at?: string
          end_time?: string
          event_id?: string
          id?: string
          spa_room_id?: string | null
          space?: string | null
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_event_blocks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_event_blocks_spa_room_id_fkey"
            columns: ["spa_room_id"]
            isOneToOne: false
            referencedRelation: "spa_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      private_event_invoices: {
        Row: {
          amount_cents: number
          created_at: string
          created_by: string | null
          due_date: string | null
          event_id: string
          id: string
          kind: string
          label: string | null
          notes: string | null
          paid_at: string | null
          pay_token: string
          payment_method: string | null
          sent_at: string | null
          status: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          event_id: string
          id?: string
          kind?: string
          label?: string | null
          notes?: string | null
          paid_at?: string | null
          pay_token?: string
          payment_method?: string | null
          sent_at?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
        }
        Update: {
          amount_cents?: number
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          event_id?: string
          id?: string
          kind?: string
          label?: string | null
          notes?: string | null
          paid_at?: string | null
          pay_token?: string
          payment_method?: string | null
          sent_at?: string | null
          status?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "private_event_invoices_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      private_event_line_items: {
        Row: {
          created_at: string
          event_id: string
          id: string
          label: string
          quantity: number
          sort_order: number
          taxable: boolean
          unit_price_cents: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          id?: string
          label: string
          quantity?: number
          sort_order?: number
          taxable?: boolean
          unit_price_cents?: number
        }
        Update: {
          created_at?: string
          event_id?: string
          id?: string
          label?: string
          quantity?: number
          sort_order?: number
          taxable?: boolean
          unit_price_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "private_event_line_items_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      private_event_requests: {
        Row: {
          budget_range: string | null
          converted_event_id: string | null
          created_at: string
          email: string
          event_type: string | null
          first_name: string
          guest_count: number | null
          id: string
          last_name: string
          notes: string | null
          phone: string | null
          preferred_date: string | null
          preferred_time: string | null
          spaces: string[]
          status: string
        }
        ComputedFields: never
        Insert: {
          budget_range?: string | null
          converted_event_id?: string | null
          created_at?: string
          email: string
          event_type?: string | null
          first_name: string
          guest_count?: number | null
          id?: string
          last_name: string
          notes?: string | null
          phone?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          spaces?: string[]
          status?: string
        }
        Update: {
          budget_range?: string | null
          converted_event_id?: string | null
          created_at?: string
          email?: string
          event_type?: string | null
          first_name?: string
          guest_count?: number | null
          id?: string
          last_name?: string
          notes?: string | null
          phone?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          spaces?: string[]
          status?: string
        }
        Relationships: []
      }
      private_event_tasks: {
        Row: {
          assignee: string | null
          created_at: string
          done_at: string | null
          due_date: string | null
          event_id: string
          id: string
          is_done: boolean
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          assignee?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          event_id: string
          id?: string
          is_done?: boolean
          sort_order?: number
          title: string
        }
        Update: {
          assignee?: string | null
          created_at?: string
          done_at?: string | null
          due_date?: string | null
          event_id?: string
          id?: string
          is_done?: boolean
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_event_tasks_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      private_events: {
        Row: {
          balance_due_date: string | null
          client_email: string | null
          client_first_name: string | null
          client_last_name: string | null
          client_phone: string | null
          created_at: string
          created_by: string | null
          deposit_type: string
          deposit_value: number
          end_time: string | null
          event_date: string | null
          event_type: string | null
          flat_total_cents: number | null
          guest_count: number | null
          id: string
          internal_notes: string | null
          member_id: string | null
          pass_processing_fee: boolean
          request_id: string | null
          spaces: string[]
          stage: string
          start_time: string | null
          tax_enabled: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          balance_due_date?: string | null
          client_email?: string | null
          client_first_name?: string | null
          client_last_name?: string | null
          client_phone?: string | null
          created_at?: string
          created_by?: string | null
          deposit_type?: string
          deposit_value?: number
          end_time?: string | null
          event_date?: string | null
          event_type?: string | null
          flat_total_cents?: number | null
          guest_count?: number | null
          id?: string
          internal_notes?: string | null
          member_id?: string | null
          pass_processing_fee?: boolean
          request_id?: string | null
          spaces?: string[]
          stage?: string
          start_time?: string | null
          tax_enabled?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          balance_due_date?: string | null
          client_email?: string | null
          client_first_name?: string | null
          client_last_name?: string | null
          client_phone?: string | null
          created_at?: string
          created_by?: string | null
          deposit_type?: string
          deposit_value?: number
          end_time?: string | null
          event_date?: string | null
          event_type?: string | null
          flat_total_cents?: number | null
          guest_count?: number | null
          id?: string
          internal_notes?: string | null
          member_id?: string | null
          pass_processing_fee?: boolean
          request_id?: string | null
          spaces?: string[]
          stage?: string
          start_time?: string | null
          tax_enabled?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "private_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_events_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "private_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "private_event_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      processed_webhook_events: {
        Row: {
          error_message: string | null
          event_id: string
          event_type: string
          id: string
          metadata: Json | null
          processed_at: string
          processing_result: string | null
        }
        ComputedFields: never
        Insert: {
          error_message?: string | null
          event_id: string
          event_type: string
          id?: string
          metadata?: Json | null
          processed_at?: string
          processing_result?: string | null
        }
        Update: {
          error_message?: string | null
          event_id?: string
          event_type?: string
          id?: string
          metadata?: Json | null
          processed_at?: string
          processing_result?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          city: string | null
          class_package_agreement_signed: boolean | null
          class_package_agreement_signed_at: string | null
          created_at: string
          date_of_birth: string | null
          email: string
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          first_name: string
          fitness_goals: string | null
          guest_pass_agreement_signed: boolean | null
          guest_pass_agreement_signed_at: string | null
          id: string
          kids_care_agreement_signed: boolean | null
          kids_care_agreement_signed_at: string | null
          kids_care_service_form_completed: boolean | null
          kids_care_service_form_completed_at: string | null
          last_name: string
          manager_refund_code: string | null
          membership_agreement_signed: boolean
          membership_agreement_signed_at: string | null
          merged_into_user_id: string | null
          phone: string | null
          private_event_agreement_signed: boolean | null
          private_event_agreement_signed_at: string | null
          single_class_pass_agreement_signed: boolean | null
          single_class_pass_agreement_signed_at: string | null
          sms_opt_in: boolean
          sms_opt_in_at: string | null
          sms_opt_in_source: string | null
          sms_opt_out_at: string | null
          sms_opt_out_source: string | null
          state: string | null
          updated_at: string
          user_id: string
          waiver_signed: boolean
          waiver_signed_at: string | null
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          address_line1?: string | null
          address_line2?: string | null
          city?: string | null
          class_package_agreement_signed?: boolean | null
          class_package_agreement_signed_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          email: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name: string
          fitness_goals?: string | null
          guest_pass_agreement_signed?: boolean | null
          guest_pass_agreement_signed_at?: string | null
          id?: string
          kids_care_agreement_signed?: boolean | null
          kids_care_agreement_signed_at?: string | null
          kids_care_service_form_completed?: boolean | null
          kids_care_service_form_completed_at?: string | null
          last_name: string
          manager_refund_code?: string | null
          membership_agreement_signed?: boolean
          membership_agreement_signed_at?: string | null
          merged_into_user_id?: string | null
          phone?: string | null
          private_event_agreement_signed?: boolean | null
          private_event_agreement_signed_at?: string | null
          single_class_pass_agreement_signed?: boolean | null
          single_class_pass_agreement_signed_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
          state?: string | null
          updated_at?: string
          user_id: string
          waiver_signed?: boolean
          waiver_signed_at?: string | null
          zip_code?: string | null
        }
        Update: {
          address_line1?: string | null
          address_line2?: string | null
          city?: string | null
          class_package_agreement_signed?: boolean | null
          class_package_agreement_signed_at?: string | null
          created_at?: string
          date_of_birth?: string | null
          email?: string
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          first_name?: string
          fitness_goals?: string | null
          guest_pass_agreement_signed?: boolean | null
          guest_pass_agreement_signed_at?: string | null
          id?: string
          kids_care_agreement_signed?: boolean | null
          kids_care_agreement_signed_at?: string | null
          kids_care_service_form_completed?: boolean | null
          kids_care_service_form_completed_at?: string | null
          last_name?: string
          manager_refund_code?: string | null
          membership_agreement_signed?: boolean
          membership_agreement_signed_at?: string | null
          merged_into_user_id?: string | null
          phone?: string | null
          private_event_agreement_signed?: boolean | null
          private_event_agreement_signed_at?: string | null
          single_class_pass_agreement_signed?: boolean | null
          single_class_pass_agreement_signed_at?: string | null
          sms_opt_in?: boolean
          sms_opt_in_at?: string | null
          sms_opt_in_source?: string | null
          sms_opt_out_at?: string | null
          sms_opt_out_source?: string | null
          state?: string | null
          updated_at?: string
          user_id?: string
          waiver_signed?: boolean
          waiver_signed_at?: string | null
          zip_code?: string | null
        }
        Relationships: []
      }
      program_workouts: {
        Row: {
          completed_at: string | null
          created_at: string
          day_number: number
          duration_minutes: number | null
          exercises: NonNullable<Json>
          focus_area: string | null
          id: string
          is_completed: boolean | null
          notes: string | null
          program_id: string
          updated_at: string
          week_number: number
          workout_name: string
          workout_type: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          day_number: number
          duration_minutes?: number | null
          exercises?: NonNullable<Json>
          focus_area?: string | null
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          program_id: string
          updated_at?: string
          week_number: number
          workout_name: string
          workout_type?: string | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          day_number?: number
          duration_minutes?: number | null
          exercises?: NonNullable<Json>
          focus_area?: string | null
          id?: string
          is_completed?: boolean | null
          notes?: string | null
          program_id?: string
          updated_at?: string
          week_number?: number
          workout_name?: string
          workout_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "program_workouts_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "workout_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      promo_campaign_log: {
        Row: {
          credits_allocated: number
          id: string
          members_errored: number
          members_skipped: number
          sent_at: string
          sent_by: string | null
        }
        ComputedFields: never
        Insert: {
          credits_allocated?: number
          id?: string
          members_errored?: number
          members_skipped?: number
          sent_at?: string
          sent_by?: string | null
        }
        Update: {
          credits_allocated?: number
          id?: string
          members_errored?: number
          members_skipped?: number
          sent_at?: string
          sent_by?: string | null
        }
        Relationships: []
      }
      promotion_email_jobs: {
        Row: {
          audience: string
          body: string
          created_at: string
          error_message: string | null
          failed_count: number
          id: string
          kind: string
          promotion_id: string
          scheduled_for: string
          sent_at: string | null
          sent_count: number
          status: string
          subject: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          body: string
          created_at?: string
          error_message?: string | null
          failed_count?: number
          id?: string
          kind: string
          promotion_id: string
          scheduled_for: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject: string
          updated_at?: string
        }
        Update: {
          audience?: string
          body?: string
          created_at?: string
          error_message?: string | null
          failed_count?: number
          id?: string
          kind?: string
          promotion_id?: string
          scheduled_for?: string
          sent_at?: string | null
          sent_count?: number
          status?: string
          subject?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "promotion_email_jobs_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotion_redemptions: {
        Row: {
          created_at: string
          discount_cents: number | null
          email: string | null
          final_cents: number | null
          id: string
          original_cents: number | null
          pricing_id: string | null
          promotion_id: string
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discount_cents?: number | null
          email?: string | null
          final_cents?: number | null
          id?: string
          original_cents?: number | null
          pricing_id?: string | null
          promotion_id: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          discount_cents?: number | null
          email?: string | null
          final_cents?: number | null
          id?: string
          original_cents?: number | null
          pricing_id?: string | null
          promotion_id?: string
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "promotion_redemptions_promotion_id_fkey"
            columns: ["promotion_id"]
            isOneToOne: false
            referencedRelation: "promotions"
            referencedColumns: ["id"]
          },
        ]
      }
      promotions: {
        Row: {
          applies_to_all: boolean
          auto_apply: boolean
          created_at: string
          created_by: string | null
          default_audience: string
          description: string | null
          discount_type: string
          discount_value: number
          ends_at: string
          id: string
          max_redemptions: number | null
          name: string
          once_per_customer: boolean
          pricing_ids: string[]
          promo_code: string | null
          redemption_count: number
          remind_3_days_before_end: boolean
          remind_last_day: boolean
          remind_on_launch: boolean
          scope_type: string
          starts_at: string
          status: string
          stripe_coupon_id: string | null
          stripe_promotion_code_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          applies_to_all?: boolean
          auto_apply?: boolean
          created_at?: string
          created_by?: string | null
          default_audience?: string
          description?: string | null
          discount_type: string
          discount_value: number
          ends_at: string
          id?: string
          max_redemptions?: number | null
          name: string
          once_per_customer?: boolean
          pricing_ids?: string[]
          promo_code?: string | null
          redemption_count?: number
          remind_3_days_before_end?: boolean
          remind_last_day?: boolean
          remind_on_launch?: boolean
          scope_type?: string
          starts_at: string
          status?: string
          stripe_coupon_id?: string | null
          stripe_promotion_code_id?: string | null
          updated_at?: string
        }
        Update: {
          applies_to_all?: boolean
          auto_apply?: boolean
          created_at?: string
          created_by?: string | null
          default_audience?: string
          description?: string | null
          discount_type?: string
          discount_value?: number
          ends_at?: string
          id?: string
          max_redemptions?: number | null
          name?: string
          once_per_customer?: boolean
          pricing_ids?: string[]
          promo_code?: string | null
          redemption_count?: number
          remind_3_days_before_end?: boolean
          remind_last_day?: boolean
          remind_on_launch?: boolean
          scope_type?: string
          starts_at?: string
          status?: string
          stripe_coupon_id?: string | null
          stripe_promotion_code_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pt_activity_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          detail: string | null
          id: string
          metadata: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          metadata?: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          detail?: string | null
          id?: string
          metadata?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: []
      }
      pt_alerts: {
        Row: {
          alert_type: string
          assigned_to: string | null
          client_user_id: string | null
          created_at: string
          created_by: string | null
          due_date: string | null
          id: string
          instructor_id: string | null
          is_resolved: boolean
          message: string
          resolution_notes: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          assigned_to?: string | null
          client_user_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          instructor_id?: string | null
          is_resolved?: boolean
          message: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          updated_at?: string
        }
        Update: {
          alert_type?: string
          assigned_to?: string | null
          client_user_id?: string | null
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          id?: string
          instructor_id?: string | null
          is_resolved?: boolean
          message?: string
          resolution_notes?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_alerts_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_alerts_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_alerts_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_appointments: {
        Row: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
          pt_pick_pass_for_appointment: string | null
        }
        ComputedFields: "pt_pick_pass_for_appointment"
        Insert: {
          amount_due_cents?: number
          availability_override_at?: string | null
          availability_override_by?: string | null
          availability_override_detail?: Json | null
          availability_override_reason?: string | null
          booked_by_admin_id?: string | null
          cancel_credit_outcome?: string | null
          cancel_outcome_reason?: string | null
          cancel_overridden_at?: string | null
          cancel_override_by?: string | null
          cancel_override_reason?: string | null
          cancel_policy_outcome?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_status?: string
          confirmed_at?: string | null
          created_at?: string
          duration_minutes?: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution?: string | null
          historical_resolution_note?: string | null
          historical_resolved_at?: string | null
          historical_resolved_by?: string | null
          id?: string
          instructor_id?: string | null
          internal_notes?: string | null
          is_waitlist?: boolean
          live_state?: NonNullable<Json>
          location_id?: string | null
          no_show_at?: string | null
          no_show_consumed?: boolean
          notes?: string | null
          package_deducted?: boolean
          package_deducted_at?: string | null
          paid_at?: string | null
          pass_id?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_status?: string
          pre_session_note?: string | null
          pre_session_note_updated_at?: string | null
          prep_checklist?: NonNullable<Json>
          reschedule_note?: string | null
          reservation_resolved_at?: string | null
          reservation_state?: string
          reserved_at?: string | null
          session_type_id?: string | null
          started_at?: string | null
          started_by?: string | null
          starts_at: string
          status?: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
          usage_id?: string | null
          user_id: string
          waitlist_position?: number | null
        }
        Update: {
          amount_due_cents?: number
          availability_override_at?: string | null
          availability_override_by?: string | null
          availability_override_detail?: Json | null
          availability_override_reason?: string | null
          booked_by_admin_id?: string | null
          cancel_credit_outcome?: string | null
          cancel_outcome_reason?: string | null
          cancel_overridden_at?: string | null
          cancel_override_by?: string | null
          cancel_override_reason?: string | null
          cancel_policy_outcome?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          checked_in_at?: string | null
          checked_in_by?: string | null
          completed_at?: string | null
          completed_by?: string | null
          confirmation_email_sent_at?: string | null
          confirmation_status?: string
          confirmed_at?: string | null
          created_at?: string
          duration_minutes?: number
          ends_at?: string
          format?: Database["public"]["Enums"]["pt_format"]
          historical_resolution?: string | null
          historical_resolution_note?: string | null
          historical_resolved_at?: string | null
          historical_resolved_by?: string | null
          id?: string
          instructor_id?: string | null
          internal_notes?: string | null
          is_waitlist?: boolean
          live_state?: NonNullable<Json>
          location_id?: string | null
          no_show_at?: string | null
          no_show_consumed?: boolean
          notes?: string | null
          package_deducted?: boolean
          package_deducted_at?: string | null
          paid_at?: string | null
          pass_id?: string | null
          payment_method?: string | null
          payment_note?: string | null
          payment_status?: string
          pre_session_note?: string | null
          pre_session_note_updated_at?: string | null
          prep_checklist?: NonNullable<Json>
          reschedule_note?: string | null
          reservation_resolved_at?: string | null
          reservation_state?: string
          reserved_at?: string | null
          session_type_id?: string | null
          started_at?: string | null
          started_by?: string | null
          starts_at?: string
          status?: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id?: string | null
          updated_at?: string
          usage_id?: string | null
          user_id?: string
          waitlist_position?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_appointments_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "pt_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_appointments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_session_type_id_fkey"
            columns: ["session_type_id"]
            isOneToOne: false
            referencedRelation: "pt_session_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_appointments_usage_id_fkey"
            columns: ["usage_id"]
            isOneToOne: false
            referencedRelation: "pt_session_usage"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_appointments_snapshot_2d1: {
        Row: {
          ends_at: string | null
          id: string | null
          instructor_id: string | null
          snapshot_at: string | null
          starts_at: string | null
          status: string | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ends_at?: string | null
          id?: string | null
          instructor_id?: string | null
          snapshot_at?: string | null
          starts_at?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          ends_at?: string | null
          id?: string | null
          instructor_id?: string | null
          snapshot_at?: string | null
          starts_at?: string | null
          status?: string | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      pt_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after_data: Json | null
          before_data: Json | null
          changed_fields: string[] | null
          client_user_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          changed_fields?: string[] | null
          client_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          changed_fields?: string[] | null
          client_user_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
        }
        Relationships: []
      }
      pt_body_metrics: {
        Row: {
          arms_in: number | null
          body_fat_pct: number | null
          calves_in: number | null
          chest_in: number | null
          created_at: string
          created_by: string | null
          extra: NonNullable<Json>
          hips_in: number | null
          id: string
          measured_on: string
          muscle_mass_lbs: number | null
          neck_in: number | null
          notes: string | null
          thighs_in: number | null
          user_id: string
          waist_in: number | null
          weight_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          arms_in?: number | null
          body_fat_pct?: number | null
          calves_in?: number | null
          chest_in?: number | null
          created_at?: string
          created_by?: string | null
          extra?: NonNullable<Json>
          hips_in?: number | null
          id?: string
          measured_on?: string
          muscle_mass_lbs?: number | null
          neck_in?: number | null
          notes?: string | null
          thighs_in?: number | null
          user_id: string
          waist_in?: number | null
          weight_lbs?: number | null
        }
        Update: {
          arms_in?: number | null
          body_fat_pct?: number | null
          calves_in?: number | null
          chest_in?: number | null
          created_at?: string
          created_by?: string | null
          extra?: NonNullable<Json>
          hips_in?: number | null
          id?: string
          measured_on?: string
          muscle_mass_lbs?: number | null
          neck_in?: number | null
          notes?: string | null
          thighs_in?: number | null
          user_id?: string
          waist_in?: number | null
          weight_lbs?: number | null
        }
        Relationships: []
      }
      pt_client_booking_settings: {
        Row: {
          client_booking_mode: string
          id: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_booking_mode?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_booking_mode?: string
          id?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      pt_client_profiles: {
        Row: {
          body_fat_pct: number | null
          communication_prefs: NonNullable<Json>
          created_at: string
          date_of_birth: string | null
          default_location_id: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          emergency_contact_relationship: string | null
          full_name: string | null
          gender: string | null
          goals: NonNullable<Json>
          height: string | null
          height_inches: number | null
          id: string
          injuries: NonNullable<Json>
          internal_notes: string | null
          medical_clearance_required: boolean
          medical_notes: string | null
          member_id: string | null
          parq_completed_at: string | null
          parq_expires_at: string | null
          parq_status: string
          phone: string | null
          preferences: NonNullable<Json>
          primary_trainer_id: string | null
          restrictions: NonNullable<Json>
          status: string
          tags: string[]
          training_preferences: NonNullable<Json>
          updated_at: string
          updated_by: string | null
          user_id: string
          weight_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          body_fat_pct?: number | null
          communication_prefs?: NonNullable<Json>
          created_at?: string
          date_of_birth?: string | null
          default_location_id?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          full_name?: string | null
          gender?: string | null
          goals?: NonNullable<Json>
          height?: string | null
          height_inches?: number | null
          id?: string
          injuries?: NonNullable<Json>
          internal_notes?: string | null
          medical_clearance_required?: boolean
          medical_notes?: string | null
          member_id?: string | null
          parq_completed_at?: string | null
          parq_expires_at?: string | null
          parq_status?: string
          phone?: string | null
          preferences?: NonNullable<Json>
          primary_trainer_id?: string | null
          restrictions?: NonNullable<Json>
          status?: string
          tags?: string[]
          training_preferences?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          user_id: string
          weight_lbs?: number | null
        }
        Update: {
          body_fat_pct?: number | null
          communication_prefs?: NonNullable<Json>
          created_at?: string
          date_of_birth?: string | null
          default_location_id?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          emergency_contact_relationship?: string | null
          full_name?: string | null
          gender?: string | null
          goals?: NonNullable<Json>
          height?: string | null
          height_inches?: number | null
          id?: string
          injuries?: NonNullable<Json>
          internal_notes?: string | null
          medical_clearance_required?: boolean
          medical_notes?: string | null
          member_id?: string | null
          parq_completed_at?: string | null
          parq_expires_at?: string | null
          parq_status?: string
          phone?: string | null
          preferences?: NonNullable<Json>
          primary_trainer_id?: string | null
          restrictions?: NonNullable<Json>
          status?: string
          tags?: string[]
          training_preferences?: NonNullable<Json>
          updated_at?: string
          updated_by?: string | null
          user_id?: string
          weight_lbs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_client_profiles_default_location_id_fkey"
            columns: ["default_location_id"]
            isOneToOne: false
            referencedRelation: "pt_locations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_primary_trainer_id_fkey"
            columns: ["primary_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_primary_trainer_id_fkey"
            columns: ["primary_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_profiles_primary_trainer_id_fkey"
            columns: ["primary_trainer_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_client_trainers: {
        Row: {
          assigned_at: string
          assigned_by: string | null
          client_user_id: string
          ended_at: string | null
          id: string
          instructor_id: string
          relationship: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by?: string | null
          client_user_id: string
          ended_at?: string | null
          id?: string
          instructor_id: string
          relationship?: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string | null
          client_user_id?: string
          ended_at?: string | null
          id?: string
          instructor_id?: string
          relationship?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_client_trainers_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_trainers_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_client_trainers_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_communications: {
        Row: {
          appointment_id: string | null
          body: string | null
          channel: string
          client_user_id: string
          created_at: string
          created_by: string | null
          delivery_status: string
          direction: string
          error_message: string | null
          id: string
          instructor_id: string | null
          provider_message_id: string | null
          sent_at: string | null
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          body?: string | null
          channel: string
          client_user_id: string
          created_at?: string
          created_by?: string | null
          delivery_status?: string
          direction?: string
          error_message?: string | null
          id?: string
          instructor_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          subject?: string | null
        }
        Update: {
          appointment_id?: string | null
          body?: string | null
          channel?: string
          client_user_id?: string
          created_at?: string
          created_by?: string | null
          delivery_status?: string
          direction?: string
          error_message?: string | null
          id?: string
          instructor_id?: string | null
          provider_message_id?: string | null
          sent_at?: string | null
          subject?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_communications_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_communications_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_communications_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_communications_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_documents: {
        Row: {
          completed_at: string | null
          created_at: string
          doc_type: string
          expires_at: string | null
          external_url: string | null
          form_data: Json | null
          id: string
          status: string
          storage_path: string | null
          title: string
          updated_at: string
          uploaded_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          doc_type: string
          expires_at?: string | null
          external_url?: string | null
          form_data?: Json | null
          id?: string
          status?: string
          storage_path?: string | null
          title: string
          updated_at?: string
          uploaded_by?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          doc_type?: string
          expires_at?: string | null
          external_url?: string | null
          form_data?: Json | null
          id?: string
          status?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      pt_exercise_library: {
        Row: {
          category: string | null
          created_at: string
          cues: string | null
          default_reps: string | null
          default_rest: string | null
          default_sets: number | null
          default_tempo: string | null
          equipment: string | null
          id: string
          is_active: boolean
          media_url: string | null
          muscle_group: string | null
          name: string
          notes: string | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          cues?: string | null
          default_reps?: string | null
          default_rest?: string | null
          default_sets?: number | null
          default_tempo?: string | null
          equipment?: string | null
          id?: string
          is_active?: boolean
          media_url?: string | null
          muscle_group?: string | null
          name: string
          notes?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          cues?: string | null
          default_reps?: string | null
          default_rest?: string | null
          default_sets?: number | null
          default_tempo?: string | null
          equipment?: string | null
          id?: string
          is_active?: boolean
          media_url?: string | null
          muscle_group?: string | null
          name?: string
          notes?: string | null
        }
        Relationships: []
      }
      pt_invoice_line_items: {
        Row: {
          amount_cents: number
          amount_paid_cents: number
          appointment_id: string | null
          created_at: string
          description: string
          id: string
          invoice_id: string
          pass_id: string | null
          quantity: number
          settled_at: string | null
          unit_amount_cents: number
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          amount_paid_cents?: number
          appointment_id?: string | null
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          pass_id?: string | null
          quantity?: number
          settled_at?: string | null
          unit_amount_cents: number
        }
        Update: {
          amount_cents?: number
          amount_paid_cents?: number
          appointment_id?: string | null
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          pass_id?: string | null
          quantity?: number
          settled_at?: string | null
          unit_amount_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "pt_invoice_line_items_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_invoice_line_items_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "pt_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_invoice_line_items_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_invoice_line_items_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_invoices: {
        Row: {
          amount_due_cents: number
          amount_paid_cents: number
          created_at: string
          created_by: string | null
          discount_cents: number
          due_date: string | null
          id: string
          internal_notes: string | null
          invoice_number: string
          issue_date: string
          notes: string | null
          paid_at: string | null
          pass_id: string | null
          sent_at: string | null
          status: string
          subtotal_cents: number
          tax_cents: number
          total_cents: number
          updated_at: string
          user_id: string
          viewed_at: string | null
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount_due_cents?: number
          amount_paid_cents?: number
          created_at?: string
          created_by?: string | null
          discount_cents?: number
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          invoice_number: string
          issue_date?: string
          notes?: string | null
          paid_at?: string | null
          pass_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal_cents?: number
          tax_cents?: number
          total_cents?: number
          updated_at?: string
          user_id: string
          viewed_at?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount_due_cents?: number
          amount_paid_cents?: number
          created_at?: string
          created_by?: string | null
          discount_cents?: number
          due_date?: string | null
          id?: string
          internal_notes?: string | null
          invoice_number?: string
          issue_date?: string
          notes?: string | null
          paid_at?: string | null
          pass_id?: string | null
          sent_at?: string | null
          status?: string
          subtotal_cents?: number
          tax_cents?: number
          total_cents?: number
          updated_at?: string
          user_id?: string
          viewed_at?: string | null
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_invoices_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_invoices_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_locations: {
        Row: {
          address: string | null
          code: string | null
          color: string | null
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          code?: string | null
          color?: string | null
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      pt_milestones: {
        Row: {
          achieved_on: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_achieved: boolean
          milestone_type: string | null
          target_date: string | null
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achieved_on?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_achieved?: boolean
          milestone_type?: string | null
          target_date?: string | null
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          achieved_on?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_achieved?: boolean
          milestone_type?: string | null
          target_date?: string | null
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      pt_move_preferences: {
        Row: {
          remember_availability_override: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          remember_availability_override?: boolean
          user_id: string
        }
        Update: {
          remember_availability_override?: boolean
          user_id?: string
        }
        Relationships: []
      }
      pt_notes: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          id: string
          instructor_id: string | null
          scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          created_by?: string | null
          id?: string
          instructor_id?: string | null
          scope: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          id?: string
          instructor_id?: string | null
          scope?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_pack_payment_plans: {
        Row: {
          allow_staff_first_autopay_date_selection: boolean
          amount_due_at_sale_cents: number | null
          created_at: string
          created_by: string | null
          display_order: number
          down_payment_cents: number
          final_installment_cents: number | null
          frequency: string
          frequency_interval: number
          frequency_unit: string
          future_installment_count: number | null
          id: string
          installment_cents: number
          installment_count: number
          is_active: boolean
          name: string
          pack_id: string
          plan_total_cents: number | null
          session_release: number[] | null
          stripe_price_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_staff_first_autopay_date_selection?: boolean
          amount_due_at_sale_cents?: number | null
          created_at?: string
          created_by?: string | null
          display_order?: number
          down_payment_cents?: number
          final_installment_cents?: number | null
          frequency?: string
          frequency_interval?: number
          frequency_unit?: string
          future_installment_count?: number | null
          id?: string
          installment_cents?: number
          installment_count?: number
          is_active?: boolean
          name: string
          pack_id: string
          plan_total_cents?: number | null
          session_release?: number[] | null
          stripe_price_id?: string | null
          updated_at?: string
        }
        Update: {
          allow_staff_first_autopay_date_selection?: boolean
          amount_due_at_sale_cents?: number | null
          created_at?: string
          created_by?: string | null
          display_order?: number
          down_payment_cents?: number
          final_installment_cents?: number | null
          frequency?: string
          frequency_interval?: number
          frequency_unit?: string
          future_installment_count?: number | null
          id?: string
          installment_cents?: number
          installment_count?: number
          is_active?: boolean
          name?: string
          pack_id?: string
          plan_total_cents?: number | null
          session_release?: number[] | null
          stripe_price_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_pack_payment_plans_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "pt_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_packs: {
        Row: {
          allow_pay_in_full: boolean
          allow_payment_plan: boolean
          allow_payment_plans: boolean
          created_at: string
          display_order: number
          expiration_days: number
          format: Database["public"]["Enums"]["pt_format"]
          id: string
          is_active: boolean
          is_public: boolean
          name: string
          notes: string | null
          payment_plan_months: number | null
          payment_plan_stripe_price_id: string | null
          price_cents: number
          promo_audience: string | null
          promo_key: string | null
          sale_ends_at: string | null
          sale_starts_at: string | null
          sessions: number
          sold_out: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_pay_in_full?: boolean
          allow_payment_plan?: boolean
          allow_payment_plans?: boolean
          created_at?: string
          display_order?: number
          expiration_days: number
          format: Database["public"]["Enums"]["pt_format"]
          id?: string
          is_active?: boolean
          is_public?: boolean
          name: string
          notes?: string | null
          payment_plan_months?: number | null
          payment_plan_stripe_price_id?: string | null
          price_cents: number
          promo_audience?: string | null
          promo_key?: string | null
          sale_ends_at?: string | null
          sale_starts_at?: string | null
          sessions: number
          sold_out?: boolean
          updated_at?: string
        }
        Update: {
          allow_pay_in_full?: boolean
          allow_payment_plan?: boolean
          allow_payment_plans?: boolean
          created_at?: string
          display_order?: number
          expiration_days?: number
          format?: Database["public"]["Enums"]["pt_format"]
          id?: string
          is_active?: boolean
          is_public?: boolean
          name?: string
          notes?: string | null
          payment_plan_months?: number | null
          payment_plan_stripe_price_id?: string | null
          price_cents?: number
          promo_audience?: string | null
          promo_key?: string | null
          sale_ends_at?: string | null
          sale_starts_at?: string | null
          sessions?: number
          sold_out?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      pt_pass_adjustments: {
        Row: {
          adjustment_type: string
          created_at: string
          created_by: string | null
          delta_sessions: number
          expires_at_after: string | null
          expires_at_before: string | null
          id: string
          pass_id: string
          reason: string
          sessions_after: number | null
          sessions_before: number | null
          transfer_pass_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjustment_type?: string
          created_at?: string
          created_by?: string | null
          delta_sessions: number
          expires_at_after?: string | null
          expires_at_before?: string | null
          id?: string
          pass_id: string
          reason: string
          sessions_after?: number | null
          sessions_before?: number | null
          transfer_pass_id?: string | null
          user_id: string
        }
        Update: {
          adjustment_type?: string
          created_at?: string
          created_by?: string | null
          delta_sessions?: number
          expires_at_after?: string | null
          expires_at_before?: string | null
          id?: string
          pass_id?: string
          reason?: string
          sessions_after?: number | null
          sessions_before?: number | null
          transfer_pass_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_pass_adjustments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_pass_adjustments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_pass_adjustments_transfer_pass_id_fkey"
            columns: ["transfer_pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_pass_adjustments_transfer_pass_id_fkey"
            columns: ["transfer_pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_passes: {
        Row: {
          activated_at: string
          amount_due_at_sale_cents: number | null
          amount_outstanding_cents: number
          amount_paid_cents: number
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          financial_status: string
          first_autopay_date: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          intended_billing_day: number | null
          internal_notes: string | null
          new_revenue_cents: number
          notes: string | null
          original_purchase_date: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          payment_method: string | null
          payment_plan_installment_cents: number | null
          payment_plan_installments_paid: number
          payment_plan_name_snapshot: string | null
          payment_plan_next_payment_date: string | null
          payment_plan_status: string
          payment_plan_subscription_id: string | null
          payment_plan_template_id: string | null
          payment_plan_total_cents: number | null
          payment_plan_total_installments: number | null
          plan_total_cents: number | null
          price_cents_charged: number
          price_override_cents: number | null
          purchased_at: string
          renewal_reminder_count: number
          renewal_reminder_sent_at: string | null
          session_type_id: string | null
          sessions_on_hold: number
          sessions_override: number | null
          sessions_remaining: number
          sessions_total: number
          sold_by_admin_id: string | null
          source_reference: string | null
          source_system: string | null
          source_type: string
          status: Database["public"]["Enums"]["pt_pass_status"]
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          amount_due_at_sale_cents?: number | null
          amount_outstanding_cents?: number
          amount_paid_cents?: number
          catalog_price_cents?: number | null
          catalog_sessions?: number | null
          created_at?: string
          expires_at: string
          final_installment_cents?: number | null
          final_payment_date?: string | null
          financial_status?: string
          first_autopay_date?: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval?: number | null
          frequency_unit?: string | null
          future_installment_count?: number | null
          historical_value_cents?: number | null
          id?: string
          intended_billing_day?: number | null
          internal_notes?: string | null
          new_revenue_cents?: number
          notes?: string | null
          original_purchase_date?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pack_id?: string | null
          pack_name: string
          payment_method?: string | null
          payment_plan_installment_cents?: number | null
          payment_plan_installments_paid?: number
          payment_plan_name_snapshot?: string | null
          payment_plan_next_payment_date?: string | null
          payment_plan_status?: string
          payment_plan_subscription_id?: string | null
          payment_plan_template_id?: string | null
          payment_plan_total_cents?: number | null
          payment_plan_total_installments?: number | null
          plan_total_cents?: number | null
          price_cents_charged?: number
          price_override_cents?: number | null
          purchased_at?: string
          renewal_reminder_count?: number
          renewal_reminder_sent_at?: string | null
          session_type_id?: string | null
          sessions_on_hold?: number
          sessions_override?: number | null
          sessions_remaining: number
          sessions_total: number
          sold_by_admin_id?: string | null
          source_reference?: string | null
          source_system?: string | null
          source_type?: string
          status?: Database["public"]["Enums"]["pt_pass_status"]
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activated_at?: string
          amount_due_at_sale_cents?: number | null
          amount_outstanding_cents?: number
          amount_paid_cents?: number
          catalog_price_cents?: number | null
          catalog_sessions?: number | null
          created_at?: string
          expires_at?: string
          final_installment_cents?: number | null
          final_payment_date?: string | null
          financial_status?: string
          first_autopay_date?: string | null
          format?: Database["public"]["Enums"]["pt_format"]
          frequency_interval?: number | null
          frequency_unit?: string | null
          future_installment_count?: number | null
          historical_value_cents?: number | null
          id?: string
          intended_billing_day?: number | null
          internal_notes?: string | null
          new_revenue_cents?: number
          notes?: string | null
          original_purchase_date?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pack_id?: string | null
          pack_name?: string
          payment_method?: string | null
          payment_plan_installment_cents?: number | null
          payment_plan_installments_paid?: number
          payment_plan_name_snapshot?: string | null
          payment_plan_next_payment_date?: string | null
          payment_plan_status?: string
          payment_plan_subscription_id?: string | null
          payment_plan_template_id?: string | null
          payment_plan_total_cents?: number | null
          payment_plan_total_installments?: number | null
          plan_total_cents?: number | null
          price_cents_charged?: number
          price_override_cents?: number | null
          purchased_at?: string
          renewal_reminder_count?: number
          renewal_reminder_sent_at?: string | null
          session_type_id?: string | null
          sessions_on_hold?: number
          sessions_override?: number | null
          sessions_remaining?: number
          sessions_total?: number
          sold_by_admin_id?: string | null
          source_reference?: string | null
          source_system?: string | null
          source_type?: string
          status?: Database["public"]["Enums"]["pt_pass_status"]
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_passes_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "pt_packs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_passes_payment_plan_template_id_fkey"
            columns: ["payment_plan_template_id"]
            isOneToOne: false
            referencedRelation: "pt_pack_payment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_passes_session_type_id_fkey"
            columns: ["session_type_id"]
            isOneToOne: false
            referencedRelation: "pt_session_types"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_payment_allocations: {
        Row: {
          amount_cents: number
          appointment_id: string | null
          created_at: string
          id: string
          invoice_line_item_id: string | null
          pass_id: string | null
          payment_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          invoice_line_item_id?: string | null
          pass_id?: string | null
          payment_id: string
        }
        Update: {
          amount_cents?: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          invoice_line_item_id?: string | null
          pass_id?: string | null
          payment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_payment_allocations_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_allocations_invoice_line_item_id_fkey"
            columns: ["invoice_line_item_id"]
            isOneToOne: false
            referencedRelation: "pt_invoice_line_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_allocations_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_payment_allocations_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_allocations_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pt_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_payment_communications: {
        Row: {
          channel: string
          comm_type: string
          created_at: string
          created_by: string | null
          delivery_status: string
          failure_reason: string | null
          id: string
          invoice_id: string | null
          pass_id: string | null
          payment_id: string | null
          queued_at: string
          recipient: string
          sent_at: string | null
          template: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          comm_type: string
          created_at?: string
          created_by?: string | null
          delivery_status?: string
          failure_reason?: string | null
          id?: string
          invoice_id?: string | null
          pass_id?: string | null
          payment_id?: string | null
          queued_at?: string
          recipient: string
          sent_at?: string | null
          template?: string | null
          user_id?: string | null
        }
        Update: {
          channel?: string
          comm_type?: string
          created_at?: string
          created_by?: string | null
          delivery_status?: string
          failure_reason?: string | null
          id?: string
          invoice_id?: string | null
          pass_id?: string | null
          payment_id?: string | null
          queued_at?: string
          recipient?: string
          sent_at?: string | null
          template?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_payment_communications_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "pt_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_communications_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_payment_communications_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_communications_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pt_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_payment_corrections: {
        Row: {
          corrected_by: string | null
          corrected_value: string | null
          correction_type: string
          created_at: string
          field_name: string | null
          id: string
          invoice_id: string | null
          original_value: string | null
          payment_id: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          corrected_by?: string | null
          corrected_value?: string | null
          correction_type: string
          created_at?: string
          field_name?: string | null
          id?: string
          invoice_id?: string | null
          original_value?: string | null
          payment_id?: string | null
          reason: string
        }
        Update: {
          corrected_by?: string | null
          corrected_value?: string | null
          correction_type?: string
          created_at?: string
          field_name?: string | null
          id?: string
          invoice_id?: string | null
          original_value?: string | null
          payment_id?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_payment_corrections_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "pt_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_corrections_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pt_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_payment_plan_installments: {
        Row: {
          amount_cents: number
          attempt_count: number
          created_at: string
          due_date: string
          dunning_id: string | null
          failed_at: string | null
          id: string
          installment_number: number
          last_failure_reason: string | null
          original_due_date: string | null
          paid_at: string | null
          paid_via: string | null
          pass_id: string
          payment_method_brand: string | null
          payment_method_id: string | null
          payment_method_last4: string | null
          payment_plan_template_id: string | null
          rescheduled_at: string | null
          rescheduled_by: string | null
          sale_intent_id: string | null
          sessions_released: number | null
          sessions_released_at: string | null
          status: string
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          attempt_count?: number
          created_at?: string
          due_date: string
          dunning_id?: string | null
          failed_at?: string | null
          id?: string
          installment_number: number
          last_failure_reason?: string | null
          original_due_date?: string | null
          paid_at?: string | null
          paid_via?: string | null
          pass_id: string
          payment_method_brand?: string | null
          payment_method_id?: string | null
          payment_method_last4?: string | null
          payment_plan_template_id?: string | null
          rescheduled_at?: string | null
          rescheduled_by?: string | null
          sale_intent_id?: string | null
          sessions_released?: number | null
          sessions_released_at?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          attempt_count?: number
          created_at?: string
          due_date?: string
          dunning_id?: string | null
          failed_at?: string | null
          id?: string
          installment_number?: number
          last_failure_reason?: string | null
          original_due_date?: string | null
          paid_at?: string | null
          paid_via?: string | null
          pass_id?: string
          payment_method_brand?: string | null
          payment_method_id?: string | null
          payment_method_last4?: string | null
          payment_plan_template_id?: string | null
          rescheduled_at?: string | null
          rescheduled_by?: string | null
          sale_intent_id?: string | null
          sessions_released?: number | null
          sessions_released_at?: string | null
          status?: string
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_payment_plan_installments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_payment_plan_installments_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_plan_installments_payment_plan_template_id_fkey"
            columns: ["payment_plan_template_id"]
            isOneToOne: false
            referencedRelation: "pt_pack_payment_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_payment_plan_installments_sale_intent_id_fkey"
            columns: ["sale_intent_id"]
            isOneToOne: false
            referencedRelation: "pt_sale_intents"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_payments: {
        Row: {
          amount_cents: number
          created_at: string
          id: string
          idempotency_key: string | null
          internal_note: string | null
          invoice_id: string | null
          method: string
          note: string | null
          paid_at: string
          payment_type: string
          recorded_by: string | null
          reference: string | null
          refunded_cents: number
          status: string
          stripe_payment_intent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          internal_note?: string | null
          invoice_id?: string | null
          method: string
          note?: string | null
          paid_at?: string
          payment_type?: string
          recorded_by?: string | null
          reference?: string | null
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          amount_cents?: number
          created_at?: string
          id?: string
          idempotency_key?: string | null
          internal_note?: string | null
          invoice_id?: string | null
          method?: string
          note?: string | null
          paid_at?: string
          payment_type?: string
          recorded_by?: string | null
          reference?: string | null
          refunded_cents?: number
          status?: string
          stripe_payment_intent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "pt_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_performance_tests: {
        Row: {
          category: string | null
          created_at: string
          created_by: string | null
          id: string
          is_reassessment: boolean
          notes: string | null
          result_text: string | null
          test_name: string
          tested_on: string
          unit: string | null
          user_id: string
          value: number | null
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_reassessment?: boolean
          notes?: string | null
          result_text?: string | null
          test_name: string
          tested_on?: string
          unit?: string | null
          user_id: string
          value?: number | null
        }
        Update: {
          category?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          is_reassessment?: boolean
          notes?: string | null
          result_text?: string | null
          test_name?: string
          tested_on?: string
          unit?: string | null
          user_id?: string
          value?: number | null
        }
        Relationships: []
      }
      pt_program_days: {
        Row: {
          created_at: string
          day_type: string
          display_order: number
          focus: string | null
          homework: string | null
          id: string
          label: string
          notes: string | null
          phase: string | null
          program_id: string
          week_number: number
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          day_type?: string
          display_order?: number
          focus?: string | null
          homework?: string | null
          id?: string
          label: string
          notes?: string | null
          phase?: string | null
          program_id: string
          week_number?: number
          weekday?: number | null
        }
        Update: {
          created_at?: string
          day_type?: string
          display_order?: number
          focus?: string | null
          homework?: string | null
          id?: string
          label?: string
          notes?: string | null
          phase?: string | null
          program_id?: string
          week_number?: number
          weekday?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_program_days_program_id_fkey"
            columns: ["program_id"]
            isOneToOne: false
            referencedRelation: "pt_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_program_exercises: {
        Row: {
          completed_at: string | null
          completed_result: string | null
          created_at: string
          cues: string | null
          day_id: string
          display_order: number
          exercise: string
          exercise_id: string | null
          id: string
          is_pr: boolean
          load: string | null
          media_url: string | null
          modification: string | null
          notes: string | null
          previous_result: string | null
          reps: string | null
          rest: string | null
          rpe: number | null
          sets: number | null
          substitution: string | null
          superset_group: string | null
          tempo: string | null
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_result?: string | null
          created_at?: string
          cues?: string | null
          day_id: string
          display_order?: number
          exercise: string
          exercise_id?: string | null
          id?: string
          is_pr?: boolean
          load?: string | null
          media_url?: string | null
          modification?: string | null
          notes?: string | null
          previous_result?: string | null
          reps?: string | null
          rest?: string | null
          rpe?: number | null
          sets?: number | null
          substitution?: string | null
          superset_group?: string | null
          tempo?: string | null
        }
        Update: {
          completed_at?: string | null
          completed_result?: string | null
          created_at?: string
          cues?: string | null
          day_id?: string
          display_order?: number
          exercise?: string
          exercise_id?: string | null
          id?: string
          is_pr?: boolean
          load?: string | null
          media_url?: string | null
          modification?: string | null
          notes?: string | null
          previous_result?: string | null
          reps?: string | null
          rest?: string | null
          rpe?: number | null
          sets?: number | null
          substitution?: string | null
          superset_group?: string | null
          tempo?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_program_exercises_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "pt_program_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_program_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "pt_exercise_library"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_programs: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          focus_today: string | null
          goal: string | null
          id: string
          instructor_id: string | null
          is_template: boolean
          length_weeks: number | null
          name: string
          next_reassessment: string | null
          phase: string | null
          phases: NonNullable<Json>
          sessions_per_week: number | null
          start_date: string | null
          status: string
          template_id: string | null
          template_name: string | null
          updated_at: string
          user_id: string | null
          weekly_split: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          focus_today?: string | null
          goal?: string | null
          id?: string
          instructor_id?: string | null
          is_template?: boolean
          length_weeks?: number | null
          name: string
          next_reassessment?: string | null
          phase?: string | null
          phases?: NonNullable<Json>
          sessions_per_week?: number | null
          start_date?: string | null
          status?: string
          template_id?: string | null
          template_name?: string | null
          updated_at?: string
          user_id?: string | null
          weekly_split?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          focus_today?: string | null
          goal?: string | null
          id?: string
          instructor_id?: string | null
          is_template?: boolean
          length_weeks?: number | null
          name?: string
          next_reassessment?: string | null
          phase?: string | null
          phases?: NonNullable<Json>
          sessions_per_week?: number | null
          start_date?: string | null
          status?: string
          template_id?: string | null
          template_name?: string | null
          updated_at?: string
          user_id?: string | null
          weekly_split?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "pt_programs_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_programs_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_programs_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_programs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "pt_programs"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_progress_photos: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          pose: string | null
          storage_path: string
          taken_on: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          pose?: string | null
          storage_path: string
          taken_on?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          pose?: string | null
          storage_path?: string
          taken_on?: string
          user_id?: string
        }
        Relationships: []
      }
      pt_prs: {
        Row: {
          achieved_on: string
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          created_by: string | null
          exercise: string
          id: string
          notes: string | null
          previous_reps: number | null
          previous_weight_lbs: number | null
          program_exercise_id: string | null
          reps: number | null
          source: string
          status: string
          user_id: string
          weight_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          achieved_on?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          exercise: string
          id?: string
          notes?: string | null
          previous_reps?: number | null
          previous_weight_lbs?: number | null
          program_exercise_id?: string | null
          reps?: number | null
          source?: string
          status?: string
          user_id: string
          weight_lbs?: number | null
        }
        Update: {
          achieved_on?: string
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          created_by?: string | null
          exercise?: string
          id?: string
          notes?: string | null
          previous_reps?: number | null
          previous_weight_lbs?: number | null
          program_exercise_id?: string | null
          reps?: number | null
          source?: string
          status?: string
          user_id?: string
          weight_lbs?: number | null
        }
        Relationships: []
      }
      pt_refunds: {
        Row: {
          amount_cents: number
          appointment_id: string | null
          created_at: string
          id: string
          idempotency_key: string | null
          invoice_id: string | null
          method: string
          pass_id: string | null
          payment_id: string
          reason: string
          refunded_at: string
          refunded_by: string | null
          stripe_refund_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id?: string | null
          method: string
          pass_id?: string | null
          payment_id: string
          reason: string
          refunded_at?: string
          refunded_by?: string | null
          stripe_refund_id?: string | null
          user_id: string
        }
        Update: {
          amount_cents?: number
          appointment_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id?: string | null
          method?: string
          pass_id?: string | null
          payment_id?: string
          reason?: string
          refunded_at?: string
          refunded_by?: string | null
          stripe_refund_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_refunds_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_refunds_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "pt_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_refunds_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_refunds_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_refunds_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "pt_payments"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_request_events: {
        Row: {
          actor: string | null
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          id: string
          request_id: string
        }
        ComputedFields: never
        Insert: {
          actor?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          id?: string
          request_id: string
        }
        Update: {
          actor?: string | null
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          id?: string
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_request_events_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "training_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_sale_intents: {
        Row: {
          activated_at: string
          amount_charged_cents: number | null
          amount_due_at_sale_cents: number | null
          amount_due_today_cents: number | null
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          created_by: string | null
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          finalize_error: string | null
          finalized_at: string | null
          first_installment_date: string | null
          first_payment_method: string | null
          first_payment_override_cents: number | null
          first_payment_reference: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          idempotency_key: string
          installment_cents: number | null
          installment_count: number | null
          installment_count_override: number | null
          intended_billing_day: number | null
          new_revenue_cents: number | null
          notes: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          paid_at: string | null
          pass_ids: string[]
          payment_method: string
          payment_plan_name_snapshot: string | null
          payment_plan_template_id: string | null
          plan_total_cents: number | null
          planned_schedule: Json | null
          previously_paid_cents: number | null
          price_override_cents: number | null
          quantity: number
          sale_type: string
          sessions_override: number | null
          sessions_per_pack: number
          source_reference: string | null
          source_system: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          unit_price_cents: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activated_at: string
          amount_charged_cents?: number | null
          amount_due_at_sale_cents?: number | null
          amount_due_today_cents?: number | null
          catalog_price_cents?: number | null
          catalog_sessions?: number | null
          created_at?: string
          created_by?: string | null
          expires_at: string
          final_installment_cents?: number | null
          final_payment_date?: string | null
          finalize_error?: string | null
          finalized_at?: string | null
          first_installment_date?: string | null
          first_payment_method?: string | null
          first_payment_override_cents?: number | null
          first_payment_reference?: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval?: number | null
          frequency_unit?: string | null
          future_installment_count?: number | null
          historical_value_cents?: number | null
          id?: string
          idempotency_key: string
          installment_cents?: number | null
          installment_count?: number | null
          installment_count_override?: number | null
          intended_billing_day?: number | null
          new_revenue_cents?: number | null
          notes?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pack_id?: string | null
          pack_name: string
          paid_at?: string | null
          pass_ids?: string[]
          payment_method?: string
          payment_plan_name_snapshot?: string | null
          payment_plan_template_id?: string | null
          plan_total_cents?: number | null
          planned_schedule?: Json | null
          previously_paid_cents?: number | null
          price_override_cents?: number | null
          quantity?: number
          sale_type?: string
          sessions_override?: number | null
          sessions_per_pack: number
          source_reference?: string | null
          source_system?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          unit_price_cents?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          activated_at?: string
          amount_charged_cents?: number | null
          amount_due_at_sale_cents?: number | null
          amount_due_today_cents?: number | null
          catalog_price_cents?: number | null
          catalog_sessions?: number | null
          created_at?: string
          created_by?: string | null
          expires_at?: string
          final_installment_cents?: number | null
          final_payment_date?: string | null
          finalize_error?: string | null
          finalized_at?: string | null
          first_installment_date?: string | null
          first_payment_method?: string | null
          first_payment_override_cents?: number | null
          first_payment_reference?: string | null
          format?: Database["public"]["Enums"]["pt_format"]
          frequency_interval?: number | null
          frequency_unit?: string | null
          future_installment_count?: number | null
          historical_value_cents?: number | null
          id?: string
          idempotency_key?: string
          installment_cents?: number | null
          installment_count?: number | null
          installment_count_override?: number | null
          intended_billing_day?: number | null
          new_revenue_cents?: number | null
          notes?: string | null
          override_at?: string | null
          override_by?: string | null
          override_reason?: string | null
          pack_id?: string | null
          pack_name?: string
          paid_at?: string | null
          pass_ids?: string[]
          payment_method?: string
          payment_plan_name_snapshot?: string | null
          payment_plan_template_id?: string | null
          plan_total_cents?: number | null
          planned_schedule?: Json | null
          previously_paid_cents?: number | null
          price_override_cents?: number | null
          quantity?: number
          sale_type?: string
          sessions_override?: number | null
          sessions_per_pack?: number
          source_reference?: string | null
          source_system?: string | null
          status?: string
          stripe_payment_intent_id?: string | null
          stripe_subscription_id?: string | null
          unit_price_cents?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_sale_intents_payment_plan_template_id_fkey"
            columns: ["payment_plan_template_id"]
            isOneToOne: false
            referencedRelation: "pt_pack_payment_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_saved_views: {
        Row: {
          created_at: string
          filters: NonNullable<Json>
          id: string
          is_shared: boolean
          name: string
          owner_id: string
          scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          is_shared?: boolean
          name: string
          owner_id: string
          scope?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          filters?: NonNullable<Json>
          id?: string
          is_shared?: boolean
          name?: string
          owner_id?: string
          scope?: string
          updated_at?: string
        }
        Relationships: []
      }
      pt_session_exercises: {
        Row: {
          appointment_id: string
          created_at: string
          cues: string | null
          display_order: number
          exercise: string
          exercise_id: string | null
          id: string
          media_url: string | null
          modification: string | null
          notes: string | null
          planned_load: string | null
          planned_reps: string | null
          planned_sets: number | null
          program_exercise_id: string | null
          rest: string | null
          skip_reason: string | null
          status: string
          substituted_from: string | null
          tempo: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          created_at?: string
          cues?: string | null
          display_order?: number
          exercise: string
          exercise_id?: string | null
          id?: string
          media_url?: string | null
          modification?: string | null
          notes?: string | null
          planned_load?: string | null
          planned_reps?: string | null
          planned_sets?: number | null
          program_exercise_id?: string | null
          rest?: string | null
          skip_reason?: string | null
          status?: string
          substituted_from?: string | null
          tempo?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          appointment_id?: string
          created_at?: string
          cues?: string | null
          display_order?: number
          exercise?: string
          exercise_id?: string | null
          id?: string
          media_url?: string | null
          modification?: string | null
          notes?: string | null
          planned_load?: string | null
          planned_reps?: string | null
          planned_sets?: number | null
          program_exercise_id?: string | null
          rest?: string | null
          skip_reason?: string | null
          status?: string
          substituted_from?: string | null
          tempo?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_session_exercises_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_session_notes: {
        Row: {
          appointment_id: string | null
          client_recap: string | null
          created_at: string
          created_by: string | null
          energy_level: number | null
          exercise_log: NonNullable<Json>
          homework: string | null
          id: string
          instructor_id: string | null
          is_draft: boolean
          mobility_issues: string | null
          modifications: string | null
          next_focus: string | null
          objective: string | null
          observations: string | null
          pain_discomfort: string | null
          private_note: string | null
          program_id: string | null
          rpe: number | null
          session_date: string
          subjective: string | null
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          client_recap?: string | null
          created_at?: string
          created_by?: string | null
          energy_level?: number | null
          exercise_log?: NonNullable<Json>
          homework?: string | null
          id?: string
          instructor_id?: string | null
          is_draft?: boolean
          mobility_issues?: string | null
          modifications?: string | null
          next_focus?: string | null
          objective?: string | null
          observations?: string | null
          pain_discomfort?: string | null
          private_note?: string | null
          program_id?: string | null
          rpe?: number | null
          session_date?: string
          subjective?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          client_recap?: string | null
          created_at?: string
          created_by?: string | null
          energy_level?: number | null
          exercise_log?: NonNullable<Json>
          homework?: string | null
          id?: string
          instructor_id?: string | null
          is_draft?: boolean
          mobility_issues?: string | null
          modifications?: string | null
          next_focus?: string | null
          objective?: string | null
          observations?: string | null
          pain_discomfort?: string | null
          private_note?: string | null
          program_id?: string | null
          rpe?: number | null
          session_date?: string
          subjective?: string | null
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_session_notes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_notes_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_session_sets: {
        Row: {
          appointment_id: string
          completed: boolean
          completed_at: string | null
          created_at: string
          distance: number | null
          distance_unit: string | null
          duration_seconds: number | null
          id: string
          is_pr: boolean
          notes: string | null
          pain_flag: boolean
          reps: number | null
          rpe: number | null
          session_exercise_id: string
          set_number: number
          updated_at: string
          user_id: string
          weight_lbs: number | null
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          distance?: number | null
          distance_unit?: string | null
          duration_seconds?: number | null
          id?: string
          is_pr?: boolean
          notes?: string | null
          pain_flag?: boolean
          reps?: number | null
          rpe?: number | null
          session_exercise_id: string
          set_number: number
          updated_at?: string
          user_id: string
          weight_lbs?: number | null
        }
        Update: {
          appointment_id?: string
          completed?: boolean
          completed_at?: string | null
          created_at?: string
          distance?: number | null
          distance_unit?: string | null
          duration_seconds?: number | null
          id?: string
          is_pr?: boolean
          notes?: string | null
          pain_flag?: boolean
          reps?: number | null
          rpe?: number | null
          session_exercise_id?: string
          set_number?: number
          updated_at?: string
          user_id?: string
          weight_lbs?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_session_sets_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_sets_session_exercise_id_fkey"
            columns: ["session_exercise_id"]
            isOneToOne: false
            referencedRelation: "pt_session_exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_session_types: {
        Row: {
          capacity: number
          client_requestable: boolean
          code: string | null
          color: string | null
          created_at: string
          default_location_id: string | null
          default_price_cents: number
          description: string | null
          display_order: number
          duration_minutes: number
          format: Database["public"]["Enums"]["pt_format"] | null
          id: string
          is_active: boolean
          name: string
          request_only: boolean
          required_format: Database["public"]["Enums"]["pt_format"] | null
          requires_package: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          client_requestable?: boolean
          code?: string | null
          color?: string | null
          created_at?: string
          default_location_id?: string | null
          default_price_cents?: number
          description?: string | null
          display_order?: number
          duration_minutes?: number
          format?: Database["public"]["Enums"]["pt_format"] | null
          id?: string
          is_active?: boolean
          name: string
          request_only?: boolean
          required_format?: Database["public"]["Enums"]["pt_format"] | null
          requires_package?: boolean
          updated_at?: string
        }
        Update: {
          capacity?: number
          client_requestable?: boolean
          code?: string | null
          color?: string | null
          created_at?: string
          default_location_id?: string | null
          default_price_cents?: number
          description?: string | null
          display_order?: number
          duration_minutes?: number
          format?: Database["public"]["Enums"]["pt_format"] | null
          id?: string
          is_active?: boolean
          name?: string
          request_only?: boolean
          required_format?: Database["public"]["Enums"]["pt_format"] | null
          requires_package?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_session_types_default_location_id_fkey"
            columns: ["default_location_id"]
            isOneToOne: false
            referencedRelation: "pt_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_session_usage: {
        Row: {
          appointment_id: string | null
          created_at: string
          created_by: string | null
          event_type: string
          id: string
          idempotency_key: string | null
          notes: string | null
          pass_id: string
          quantity: number
          reason: string | null
          reversal_reason: string | null
          reversed_at: string | null
          reversed_by: string | null
          reversed_by_usage_id: string | null
          reverses_usage_id: string | null
          sessions_after: number | null
          sessions_before: number | null
          used_at: string
          used_by_admin_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          pass_id: string
          quantity?: number
          reason?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_by_usage_id?: string | null
          reverses_usage_id?: string | null
          sessions_after?: number | null
          sessions_before?: number | null
          used_at?: string
          used_by_admin_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          created_by?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string | null
          notes?: string | null
          pass_id?: string
          quantity?: number
          reason?: string | null
          reversal_reason?: string | null
          reversed_at?: string | null
          reversed_by?: string | null
          reversed_by_usage_id?: string | null
          reverses_usage_id?: string | null
          sessions_after?: number | null
          sessions_before?: number | null
          used_at?: string
          used_by_admin_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_session_usage_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_usage_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_pass_balances"
            referencedColumns: ["pass_id"]
          },
          {
            foreignKeyName: "pt_session_usage_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "pt_passes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_usage_reversed_by_usage_id_fkey"
            columns: ["reversed_by_usage_id"]
            isOneToOne: false
            referencedRelation: "pt_session_usage"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_session_usage_reverses_usage_id_fkey"
            columns: ["reverses_usage_id"]
            isOneToOne: false
            referencedRelation: "pt_session_usage"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_tasks: {
        Row: {
          appointment_id: string | null
          assigned_to: string | null
          client_user_id: string | null
          completed_at: string | null
          created_at: string
          created_by: string | null
          detail: string | null
          due_at: string | null
          id: string
          instructor_id: string | null
          parent_task_id: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          recurrence: string
          recurrence_interval: number
          recurrence_until: string | null
          status: string
          task_type: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          assigned_to?: string | null
          client_user_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          due_at?: string | null
          id?: string
          instructor_id?: string | null
          parent_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          recurrence?: string
          recurrence_interval?: number
          recurrence_until?: string | null
          status?: string
          task_type?: string
          title: string
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          assigned_to?: string | null
          client_user_id?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          detail?: string | null
          due_at?: string | null
          id?: string
          instructor_id?: string | null
          parent_task_id?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          recurrence?: string
          recurrence_interval?: number
          recurrence_until?: string | null
          status?: string
          task_type?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_tasks_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_tasks_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_tasks_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_tasks_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_tasks_parent_task_id_fkey"
            columns: ["parent_task_id"]
            isOneToOne: false
            referencedRelation: "pt_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_availability: {
        Row: {
          created_at: string
          effective_end: string | null
          effective_start: string | null
          end_time: string
          id: string
          instructor_id: string
          is_public: boolean
          label: string | null
          start_time: string
          updated_at: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          effective_end?: string | null
          effective_start?: string | null
          end_time: string
          id?: string
          instructor_id: string
          is_public?: boolean
          label?: string | null
          start_time: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          effective_end?: string | null
          effective_start?: string | null
          end_time?: string
          id?: string
          instructor_id?: string
          is_public?: boolean
          label?: string | null
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_availability_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_availability_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_availability_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_client_booking: {
        Row: {
          client_booking_mode: string
          instructor_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          client_booking_mode?: string
          instructor_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          client_booking_mode?: string
          instructor_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_client_booking_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: true
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_client_booking_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: true
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_client_booking_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: true
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_formats: {
        Row: {
          created_at: string
          format: Database["public"]["Enums"]["pt_format"]
          instructor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          format: Database["public"]["Enums"]["pt_format"]
          instructor_id: string
        }
        Update: {
          created_at?: string
          format?: Database["public"]["Enums"]["pt_format"]
          instructor_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_formats_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_formats_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_formats_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_locations: {
        Row: {
          created_at: string
          instructor_id: string
          location_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          instructor_id: string
          location_id: string
        }
        Update: {
          created_at?: string
          instructor_id?: string
          location_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_locations_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_locations_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_locations_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_locations_location_id_fkey"
            columns: ["location_id"]
            isOneToOne: false
            referencedRelation: "pt_locations"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_overrides: {
        Row: {
          created_at: string
          date: string
          end_date: string | null
          end_time: string | null
          id: string
          instructor_id: string
          is_public: boolean
          is_public_reason: boolean
          kind: string
          note: string | null
          start_time: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date: string
          end_date?: string | null
          end_time?: string | null
          id?: string
          instructor_id: string
          is_public?: boolean
          is_public_reason?: boolean
          kind: string
          note?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          end_date?: string | null
          end_time?: string | null
          id?: string
          instructor_id?: string
          is_public?: boolean
          is_public_reason?: boolean
          kind?: string
          note?: string | null
          start_time?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_overrides_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_overrides_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_overrides_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_schedule_history: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          changed_by_name: string | null
          id: string
          instructor_id: string
          restored_at: string | null
          restored_by: string | null
          row_data: NonNullable<Json>
          row_id: string
          source_table: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          id?: string
          instructor_id: string
          restored_at?: string | null
          restored_by?: string | null
          row_data: NonNullable<Json>
          row_id: string
          source_table: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          changed_by_name?: string | null
          id?: string
          instructor_id?: string
          restored_at?: string | null
          restored_by?: string | null
          row_data?: NonNullable<Json>
          row_id?: string
          source_table?: string
        }
        Relationships: []
      }
      pt_trainer_services: {
        Row: {
          created_at: string
          instructor_id: string
          session_type_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          instructor_id: string
          session_type_id: string
        }
        Update: {
          created_at?: string
          instructor_id?: string
          session_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_services_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_services_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_services_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_services_session_type_id_fkey"
            columns: ["session_type_id"]
            isOneToOne: false
            referencedRelation: "pt_session_types"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_trainer_waitlist_slots: {
        Row: {
          id: string
          instructor_id: string
          slot_date: string
          start_time: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          instructor_id: string
          slot_date: string
          start_time: string
        }
        Update: {
          id?: string
          instructor_id?: string
          slot_date?: string
          start_time?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_trainer_waitlist_slots_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_waitlist_slots_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_trainer_waitlist_slots_instructor_id_fkey"
            columns: ["instructor_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      pt_waitlist: {
        Row: {
          client_user_id: string
          created_at: string
          created_by: string | null
          earliest_time: string | null
          flexibility: string
          id: string
          latest_time: string | null
          notes: string | null
          preferred_date: string | null
          preferred_time: string | null
          preferred_trainer_id: string | null
          session_type_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_user_id: string
          created_at?: string
          created_by?: string | null
          earliest_time?: string | null
          flexibility?: string
          id?: string
          latest_time?: string | null
          notes?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          preferred_trainer_id?: string | null
          session_type_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          client_user_id?: string
          created_at?: string
          created_by?: string | null
          earliest_time?: string | null
          flexibility?: string
          id?: string
          latest_time?: string | null
          notes?: string | null
          preferred_date?: string | null
          preferred_time?: string | null
          preferred_trainer_id?: string | null
          session_type_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pt_waitlist_preferred_trainer_id_fkey"
            columns: ["preferred_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_waitlist_preferred_trainer_id_fkey"
            columns: ["preferred_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_waitlist_preferred_trainer_id_fkey"
            columns: ["preferred_trainer_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pt_waitlist_session_type_id_fkey"
            columns: ["session_type_id"]
            isOneToOne: false
            referencedRelation: "pt_session_types"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth_key: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_key: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_key?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          member_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_codes_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      referral_point_transactions: {
        Row: {
          created_at: string
          description: string
          id: string
          member_id: string
          points: number
          reference_id: string | null
          transaction_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description: string
          id?: string
          member_id: string
          points: number
          reference_id?: string | null
          transaction_type: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          member_id?: string
          points?: number
          reference_id?: string | null
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_point_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_point_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referral_point_transactions_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      refund_requests: {
        Row: {
          amount_cents: number
          approved_by: string | null
          charge_type: string
          created_at: string
          currency: string
          error_message: string | null
          id: string
          manager_code: string | null
          member_id: string | null
          original_charge_id: string | null
          original_payment_intent_id: string | null
          processed_at: string | null
          reason: string | null
          refund_type: string
          requested_by: string | null
          status: string
          stripe_refund_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          approved_by?: string | null
          charge_type: string
          created_at?: string
          currency?: string
          error_message?: string | null
          id?: string
          manager_code?: string | null
          member_id?: string | null
          original_charge_id?: string | null
          original_payment_intent_id?: string | null
          processed_at?: string | null
          reason?: string | null
          refund_type?: string
          requested_by?: string | null
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          approved_by?: string | null
          charge_type?: string
          created_at?: string
          currency?: string
          error_message?: string | null
          id?: string
          manager_code?: string | null
          member_id?: string | null
          original_charge_id?: string | null
          original_payment_intent_id?: string | null
          processed_at?: string | null
          reason?: string | null
          refund_type?: string
          requested_by?: string | null
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "refund_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "refund_requests_original_charge_id_fkey"
            columns: ["original_charge_id"]
            isOneToOne: false
            referencedRelation: "manual_charges"
            referencedColumns: ["id"]
          },
        ]
      }
      retention_outreach: {
        Row: {
          channel: string
          created_at: string
          id: string
          member_id: string
          note: string | null
          outcome: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_at?: string
          id?: string
          member_id: string
          note?: string | null
          outcome?: string
          staff_id?: string | null
        }
        Update: {
          channel?: string
          created_at?: string
          id?: string
          member_id?: string
          note?: string | null
          outcome?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retention_outreach_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retention_outreach_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retention_outreach_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_ledger: {
        Row: {
          area: string
          business_date: string
          description: string | null
          estimated: boolean
          fee_cents: number
          gross_cents: number
          id: string
          kind: string
          label: string | null
          line_no: number
          member_id: string | null
          metadata: NonNullable<Json>
          net_cents: number | null
          occurred_at: string
          source: string
          source_ref: string
          stripe_balance_txn_id: string | null
          stripe_charge_id: string | null
          stripe_customer_id: string | null
          stripe_fee_cents: number
          stripe_invoice_id: string | null
          stripe_payment_intent_id: string | null
          synced_at: string
          tax_cents: number
          taxable: boolean
          tender: string
          tip_cents: number
        }
        ComputedFields: never
        Insert: {
          area: string
          business_date: string
          description?: string | null
          estimated?: boolean
          fee_cents?: number
          gross_cents: number
          id?: string
          kind: string
          label?: string | null
          line_no?: number
          member_id?: string | null
          metadata?: NonNullable<Json>
          net_cents?: never
          occurred_at: string
          source: string
          source_ref: string
          stripe_balance_txn_id?: string | null
          stripe_charge_id?: string | null
          stripe_customer_id?: string | null
          stripe_fee_cents?: number
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          synced_at?: string
          tax_cents?: number
          taxable?: boolean
          tender: string
          tip_cents?: number
        }
        Update: {
          area?: string
          business_date?: string
          description?: string | null
          estimated?: boolean
          fee_cents?: number
          gross_cents?: number
          id?: string
          kind?: string
          label?: string | null
          line_no?: number
          member_id?: string | null
          metadata?: NonNullable<Json>
          net_cents?: never
          occurred_at?: string
          source?: string
          source_ref?: string
          stripe_balance_txn_id?: string | null
          stripe_charge_id?: string | null
          stripe_customer_id?: string | null
          stripe_fee_cents?: number
          stripe_invoice_id?: string | null
          stripe_payment_intent_id?: string | null
          synced_at?: string
          tax_cents?: number
          taxable?: boolean
          tender?: string
          tip_cents?: number
        }
        Relationships: [
          {
            foreignKeyName: "revenue_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revenue_ledger_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      revenue_ledger_sync_state: {
        Row: {
          cursor_unix: number | null
          key: string
          last_result: Json | null
          last_run_at: string | null
          last_success_at: string | null
        }
        ComputedFields: never
        Insert: {
          cursor_unix?: number | null
          key: string
          last_result?: Json | null
          last_run_at?: string | null
          last_success_at?: string | null
        }
        Update: {
          cursor_unix?: number | null
          key?: string
          last_result?: Json | null
          last_run_at?: string | null
          last_success_at?: string | null
        }
        Relationships: []
      }
      ritual_collections: {
        Row: {
          archived_at: string | null
          created_at: string
          description: string | null
          eligibility_note: string | null
          email_image_url: string | null
          expectation: string | null
          id: string
          image_url: string | null
          is_active: boolean
          name: string
          slug: string
          sort_order: number
          tagline: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          eligibility_note?: string | null
          email_image_url?: string | null
          expectation?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name: string
          slug: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          description?: string | null
          eligibility_note?: string | null
          email_image_url?: string | null
          expectation?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean
          name?: string
          slug?: string
          sort_order?: number
          tagline?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      scanner_access_logs: {
        Row: {
          access_denied_reason: string | null
          access_granted: boolean
          auto_checked_in: boolean | null
          check_in_id: string | null
          device_type: string | null
          id: string
          member_id: string | null
          member_id_text: string | null
          notes: string | null
          override_reason: string | null
          override_used: boolean | null
          payment_status: Json | null
          scanned_at: string | null
          scanned_by: string | null
        }
        ComputedFields: never
        Insert: {
          access_denied_reason?: string | null
          access_granted: boolean
          auto_checked_in?: boolean | null
          check_in_id?: string | null
          device_type?: string | null
          id?: string
          member_id?: string | null
          member_id_text?: string | null
          notes?: string | null
          override_reason?: string | null
          override_used?: boolean | null
          payment_status?: Json | null
          scanned_at?: string | null
          scanned_by?: string | null
        }
        Update: {
          access_denied_reason?: string | null
          access_granted?: boolean
          auto_checked_in?: boolean | null
          check_in_id?: string | null
          device_type?: string | null
          id?: string
          member_id?: string | null
          member_id_text?: string | null
          notes?: string | null
          override_reason?: string | null
          override_used?: boolean | null
          payment_status?: Json | null
          scanned_at?: string | null
          scanned_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scanner_access_logs_check_in_id_fkey"
            columns: ["check_in_id"]
            isOneToOne: false
            referencedRelation: "check_ins"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scanner_access_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scanner_access_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scanner_access_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      scanner_settings: {
        Row: {
          audio_feedback_enabled: boolean | null
          auto_check_in_enabled: boolean | null
          created_at: string | null
          id: string
          location_name: string
          qr_token_secret: string | null
          require_override_reason: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          audio_feedback_enabled?: boolean | null
          auto_check_in_enabled?: boolean | null
          created_at?: string | null
          id?: string
          location_name: string
          qr_token_secret?: string | null
          require_override_reason?: boolean | null
          updated_at?: string | null
        }
        Update: {
          audio_feedback_enabled?: boolean | null
          auto_check_in_enabled?: boolean | null
          created_at?: string | null
          id?: string
          location_name?: string
          qr_token_secret?: string | null
          require_override_reason?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      seasonal_class_offers: {
        Row: {
          audience: string
          cafe_credit_cents: number
          classes: number
          created_at: string
          display_order: number
          ends_at: string | null
          expiry_days: number
          first_time_only: boolean
          guest_class_credits: number
          includes_day_pass: boolean
          is_active: boolean
          key: string
          name: string
          price_cents: number
          starts_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience?: string
          cafe_credit_cents?: number
          classes: number
          created_at?: string
          display_order?: number
          ends_at?: string | null
          expiry_days: number
          first_time_only?: boolean
          guest_class_credits?: number
          includes_day_pass?: boolean
          is_active?: boolean
          key: string
          name: string
          price_cents: number
          starts_at?: string | null
          updated_at?: string
        }
        Update: {
          audience?: string
          cafe_credit_cents?: number
          classes?: number
          created_at?: string
          display_order?: number
          ends_at?: string | null
          expiry_days?: number
          first_time_only?: boolean
          guest_class_credits?: number
          includes_day_pass?: boolean
          is_active?: boolean
          key?: string
          name?: string
          price_cents?: number
          starts_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      seasonal_guest_class_credits: {
        Row: {
          booking_id: string | null
          created_at: string
          expires_at: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          pass_id: string
          redeemed_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          created_at?: string
          expires_at: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          pass_id: string
          redeemed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          booking_id?: string | null
          created_at?: string
          expires_at?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          pass_id?: string
          redeemed_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "seasonal_guest_class_credits_pass_id_fkey"
            columns: ["pass_id"]
            isOneToOne: false
            referencedRelation: "class_passes"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_campaign_recipients: {
        Row: {
          campaign_id: string
          created_at: string
          error_message: string | null
          id: string
          phone: string | null
          recipient_name: string | null
          recipient_user_id: string | null
          sent_at: string | null
          status: string
          twilio_sid: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          created_at?: string
          error_message?: string | null
          id?: string
          phone?: string | null
          recipient_name?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status: string
          twilio_sid?: string | null
        }
        Update: {
          campaign_id?: string
          created_at?: string
          error_message?: string | null
          id?: string
          phone?: string | null
          recipient_name?: string | null
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: string
          twilio_sid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "sms_campaigns"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_campaigns: {
        Row: {
          body: string
          campaign_name: string
          campaign_type: string
          created_at: string
          created_by: string | null
          error: string | null
          failed_count: number
          filters: Json | null
          goal_metadata: Json | null
          goal_type: string | null
          id: string
          media_count: number
          media_urls: NonNullable<Json>
          recipient_contacts: NonNullable<Json>
          recipient_user_ids: string[] | null
          scheduled_at: string | null
          segment_id: string | null
          sent_at: string | null
          sent_count: number
          skipped_count: number
          status: string
        }
        ComputedFields: never
        Insert: {
          body: string
          campaign_name: string
          campaign_type: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          failed_count?: number
          filters?: Json | null
          goal_metadata?: Json | null
          goal_type?: string | null
          id?: string
          media_count?: number
          media_urls?: NonNullable<Json>
          recipient_contacts?: NonNullable<Json>
          recipient_user_ids?: string[] | null
          scheduled_at?: string | null
          segment_id?: string | null
          sent_at?: string | null
          sent_count?: number
          skipped_count?: number
          status?: string
        }
        Update: {
          body?: string
          campaign_name?: string
          campaign_type?: string
          created_at?: string
          created_by?: string | null
          error?: string | null
          failed_count?: number
          filters?: Json | null
          goal_metadata?: Json | null
          goal_type?: string | null
          id?: string
          media_count?: number
          media_urls?: NonNullable<Json>
          recipient_contacts?: NonNullable<Json>
          recipient_user_ids?: string[] | null
          scheduled_at?: string | null
          segment_id?: string | null
          sent_at?: string | null
          sent_count?: number
          skipped_count?: number
          status?: string
        }
        Relationships: []
      }
      sms_class_template_overrides: {
        Row: {
          body: string
          class_type_id: string
          created_at: string
          id: string
          is_active: boolean
          template_key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          body: string
          class_type_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          template_key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          body?: string
          class_type_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          template_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_class_template_overrides_class_type_id_fkey"
            columns: ["class_type_id"]
            isOneToOne: false
            referencedRelation: "class_types"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_consent_log: {
        Row: {
          action: string
          created_at: string
          disclosure_version: string
          id: string
          ip_address: string | null
          metadata: Json | null
          phone: string | null
          source: string
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          disclosure_version?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          phone?: string | null
          source: string
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          disclosure_version?: string
          id?: string
          ip_address?: string | null
          metadata?: Json | null
          phone?: string | null
          source?: string
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      sms_marketing_leads: {
        Row: {
          consent_at: string
          consent_given: boolean
          consent_version: string | null
          created_at: string
          email: string | null
          id: string
          phone: string
          source: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          consent_at?: string
          consent_given?: boolean
          consent_version?: string | null
          created_at?: string
          email?: string | null
          id?: string
          phone: string
          source?: string
          user_agent?: string | null
        }
        Update: {
          consent_at?: string
          consent_given?: boolean
          consent_version?: string | null
          created_at?: string
          email?: string | null
          id?: string
          phone?: string
          source?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      sms_messages: {
        Row: {
          campaign_id: string | null
          contact_id: string | null
          created_at: string
          delivered_at: string | null
          direction: string
          error_code: string | null
          error_message: string | null
          id: string
          idempotency_key: string | null
          media_count: number
          media_urls: NonNullable<Json>
          message_body: string
          metadata: NonNullable<Json>
          phone: string
          recipient_user_id: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["sms_status"]
          template_key: string | null
          twilio_sid: string | null
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          contact_id?: string | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          media_count?: number
          media_urls?: NonNullable<Json>
          message_body: string
          metadata?: NonNullable<Json>
          phone: string
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["sms_status"]
          template_key?: string | null
          twilio_sid?: string | null
        }
        Update: {
          campaign_id?: string | null
          contact_id?: string | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          idempotency_key?: string | null
          media_count?: number
          media_urls?: NonNullable<Json>
          message_body?: string
          metadata?: NonNullable<Json>
          phone?: string
          recipient_user_id?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["sms_status"]
          template_key?: string | null
          twilio_sid?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sms_messages_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "email_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sms_messages_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "marketing_contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      sms_template_history: {
        Row: {
          action: string
          body: string
          changed_at: string
          changed_by: string | null
          id: string
          template_key: string
          version: number
        }
        ComputedFields: never
        Insert: {
          action: string
          body: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          template_key: string
          version: number
        }
        Update: {
          action?: string
          body?: string
          changed_at?: string
          changed_by?: string | null
          id?: string
          template_key?: string
          version?: number
        }
        Relationships: []
      }
      sms_template_overrides: {
        Row: {
          created_at: string
          draft_body: string | null
          draft_updated_at: string | null
          draft_updated_by: string | null
          published_at: string | null
          published_body: string | null
          published_by: string | null
          template_key: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          draft_body?: string | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          published_at?: string | null
          published_body?: string | null
          published_by?: string | null
          template_key: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          draft_body?: string | null
          draft_updated_at?: string | null
          draft_updated_by?: string | null
          published_at?: string | null
          published_body?: string | null
          published_by?: string | null
          template_key?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      society_event_check_ins: {
        Row: {
          checked_in_at: string | null
          checked_in_by: string | null
          event_id: string
          person_key: string
        }
        ComputedFields: never
        Insert: {
          checked_in_at?: string | null
          checked_in_by?: string | null
          event_id: string
          person_key: string
        }
        Update: {
          checked_in_at?: string | null
          checked_in_by?: string | null
          event_id?: string
          person_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "society_event_check_ins_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      society_meeting_rsvps: {
        Row: {
          confirmation_sent_at: string | null
          created_at: string
          event_id: string | null
          id: string
          response: string
          round_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          confirmation_sent_at?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          response: string
          round_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          confirmation_sent_at?: string | null
          created_at?: string
          event_id?: string | null
          id?: string
          response?: string
          round_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "society_meeting_rsvps_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      society_next_round_interest: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          phone: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          phone?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          phone?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      spa_appointments: {
        Row: {
          addons: NonNullable<Json>
          addons_total: number
          amount_paid: number | null
          appointment_date: string
          appointment_time: string
          booking_source_capture_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          checked_in_at: string | null
          cleanup_minutes: number
          client_change_choice: string | null
          client_change_note: string | null
          client_change_requested_at: string | null
          client_change_resolved_at: string | null
          client_package_id: string | null
          completed_at: string | null
          covered_checkout: Json | null
          created_at: string
          created_by_admin_name: string | null
          created_by_user_id: string | null
          created_via: string | null
          credit_id: string | null
          credit_type: Database["public"]["Enums"]["credit_type"] | null
          deposit_cents: number
          deposit_payment_intent_id: string | null
          duration_minutes: number
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          member_id: string | null
          member_notes: string | null
          member_price: number | null
          payment_choice: string
          payment_intent_id: string | null
          payment_method: string | null
          reminder_24h_sent_at: string | null
          reminder_2h_sent_at: string | null
          room_id: string | null
          service_category: string
          service_id: string
          service_name: string
          service_price: number
          setup_nudges: NonNullable<Json>
          staff_id: string | null
          staff_notes: string | null
          status: string
          tip_amount: number | null
          tip_payment_method: string | null
          treatment_zone_id: string | null
          treatment_zone_name: string | null
          updated_at: string
          user_id: string | null
          visit_type: string | null
          spa_closure_schedule: Json | null
        }
        ComputedFields: "spa_closure_schedule"
        Insert: {
          addons?: NonNullable<Json>
          addons_total?: number
          amount_paid?: number | null
          appointment_date: string
          appointment_time: string
          booking_source_capture_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          cleanup_minutes?: number
          client_change_choice?: string | null
          client_change_note?: string | null
          client_change_requested_at?: string | null
          client_change_resolved_at?: string | null
          client_package_id?: string | null
          completed_at?: string | null
          covered_checkout?: Json | null
          created_at?: string
          created_by_admin_name?: string | null
          created_by_user_id?: string | null
          created_via?: string | null
          credit_id?: string | null
          credit_type?: Database["public"]["Enums"]["credit_type"] | null
          deposit_cents?: number
          deposit_payment_intent_id?: string | null
          duration_minutes: number
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          member_id?: string | null
          member_notes?: string | null
          member_price?: number | null
          payment_choice?: string
          payment_intent_id?: string | null
          payment_method?: string | null
          reminder_24h_sent_at?: string | null
          reminder_2h_sent_at?: string | null
          room_id?: string | null
          service_category: string
          service_id: string
          service_name: string
          service_price: number
          setup_nudges?: NonNullable<Json>
          staff_id?: string | null
          staff_notes?: string | null
          status?: string
          tip_amount?: number | null
          tip_payment_method?: string | null
          treatment_zone_id?: string | null
          treatment_zone_name?: string | null
          updated_at?: string
          user_id?: string | null
          visit_type?: string | null
        }
        Update: {
          addons?: NonNullable<Json>
          addons_total?: number
          amount_paid?: number | null
          appointment_date?: string
          appointment_time?: string
          booking_source_capture_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          cleanup_minutes?: number
          client_change_choice?: string | null
          client_change_note?: string | null
          client_change_requested_at?: string | null
          client_change_resolved_at?: string | null
          client_package_id?: string | null
          completed_at?: string | null
          covered_checkout?: Json | null
          created_at?: string
          created_by_admin_name?: string | null
          created_by_user_id?: string | null
          created_via?: string | null
          credit_id?: string | null
          credit_type?: Database["public"]["Enums"]["credit_type"] | null
          deposit_cents?: number
          deposit_payment_intent_id?: string | null
          duration_minutes?: number
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          member_id?: string | null
          member_notes?: string | null
          member_price?: number | null
          payment_choice?: string
          payment_intent_id?: string | null
          payment_method?: string | null
          reminder_24h_sent_at?: string | null
          reminder_2h_sent_at?: string | null
          room_id?: string | null
          service_category?: string
          service_id?: string
          service_name?: string
          service_price?: number
          setup_nudges?: NonNullable<Json>
          staff_id?: string | null
          staff_notes?: string | null
          status?: string
          tip_amount?: number | null
          tip_payment_method?: string | null
          treatment_zone_id?: string | null
          treatment_zone_name?: string | null
          updated_at?: string
          user_id?: string | null
          visit_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_appointments_client_package_id_fkey"
            columns: ["client_package_id"]
            isOneToOne: false
            referencedRelation: "spa_client_packages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_credit_id_fkey"
            columns: ["credit_id"]
            isOneToOne: false
            referencedRelation: "member_credits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "spa_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_appointments_treatment_zone_id_fkey"
            columns: ["treatment_zone_id"]
            isOneToOne: false
            referencedRelation: "spa_treatment_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_body_wrap_intakes: {
        Row: {
          acknowledgements: NonNullable<Json>
          address: string | null
          appointment_id: string
          ate_and_hydrated: boolean | null
          created_at: string
          date_of_birth: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          full_name: string | null
          goals: string | null
          guardian_name: string | null
          guardian_signature_image: string | null
          guardian_signed_at: string | null
          health_answers: NonNullable<Json>
          health_details: string | null
          id: string
          measurement_consent: boolean
          medications: string | null
          member_id: string | null
          other_allergies: string | null
          phone: string | null
          practitioner_name: string | null
          practitioner_signed_at: string | null
          practitioner_signed_by: string | null
          signature_image: string | null
          signature_name: string | null
          signed_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledgements?: NonNullable<Json>
          address?: string | null
          appointment_id: string
          ate_and_hydrated?: boolean | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          goals?: string | null
          guardian_name?: string | null
          guardian_signature_image?: string | null
          guardian_signed_at?: string | null
          health_answers?: NonNullable<Json>
          health_details?: string | null
          id?: string
          measurement_consent?: boolean
          medications?: string | null
          member_id?: string | null
          other_allergies?: string | null
          phone?: string | null
          practitioner_name?: string | null
          practitioner_signed_at?: string | null
          practitioner_signed_by?: string | null
          signature_image?: string | null
          signature_name?: string | null
          signed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          acknowledgements?: NonNullable<Json>
          address?: string | null
          appointment_id?: string
          ate_and_hydrated?: boolean | null
          created_at?: string
          date_of_birth?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          full_name?: string | null
          goals?: string | null
          guardian_name?: string | null
          guardian_signature_image?: string | null
          guardian_signed_at?: string | null
          health_answers?: NonNullable<Json>
          health_details?: string | null
          id?: string
          measurement_consent?: boolean
          medications?: string | null
          member_id?: string | null
          other_allergies?: string | null
          phone?: string | null
          practitioner_name?: string | null
          practitioner_signed_at?: string | null
          practitioner_signed_by?: string | null
          signature_image?: string | null
          signature_name?: string | null
          signed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_body_wrap_intakes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_booking_source_captures: {
        Row: {
          created_at: string
          first_source: NonNullable<Json>
          id: string
          latest_source: NonNullable<Json>
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_source: NonNullable<Json>
          id: string
          latest_source: NonNullable<Json>
          user_id?: string | null
        }
        Update: {
          created_at?: string
          first_source?: NonNullable<Json>
          id?: string
          latest_source?: NonNullable<Json>
          user_id?: string | null
        }
        Relationships: []
      }
      spa_booking_sources: {
        Row: {
          appointment_id: string
          first_source: NonNullable<Json>
          latest_source: NonNullable<Json>
          recorded_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          first_source: NonNullable<Json>
          latest_source: NonNullable<Json>
          recorded_at?: string
        }
        Update: {
          appointment_id?: string
          first_source?: NonNullable<Json>
          latest_source?: NonNullable<Json>
          recorded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_booking_sources_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_cancellation_settlements: {
        Row: {
          appointment_id: string
          cancellation_fee_cents: number
          card_charged_cents: number
          choice: string
          client_notified_at: string | null
          created_at: string
          credit_cents: number
          credit_gift_card_id: string | null
          decided_by: string
          fee_kept_cents: number
          gift_card_restored_cents: number
          id: string
          is_late_cancel: boolean
          notes: string | null
          override_reason: string | null
          refund_cents: number
          status: string
          stripe_refund_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          cancellation_fee_cents?: number
          card_charged_cents?: number
          choice: string
          client_notified_at?: string | null
          created_at?: string
          credit_cents?: number
          credit_gift_card_id?: string | null
          decided_by: string
          fee_kept_cents?: number
          gift_card_restored_cents?: number
          id?: string
          is_late_cancel?: boolean
          notes?: string | null
          override_reason?: string | null
          refund_cents?: number
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          cancellation_fee_cents?: number
          card_charged_cents?: number
          choice?: string
          client_notified_at?: string | null
          created_at?: string
          credit_cents?: number
          credit_gift_card_id?: string | null
          decided_by?: string
          fee_kept_cents?: number
          gift_card_restored_cents?: number
          id?: string
          is_late_cancel?: boolean
          notes?: string | null
          override_reason?: string | null
          refund_cents?: number
          status?: string
          stripe_refund_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_cancellation_settlements_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_cancellation_settlements_credit_gift_card_id_fkey"
            columns: ["credit_gift_card_id"]
            isOneToOne: false
            referencedRelation: "gift_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_client_packages: {
        Row: {
          created_at: string
          created_by_user_id: string | null
          expires_on: string | null
          id: string
          member_id: string | null
          notes: string | null
          package_id: string | null
          package_name: string
          payment_intent_id: string | null
          price_paid_cents: number
          processing_fee_cents: number
          purchased_at: string
          service_key: string
          sessions_total: number
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_user_id?: string | null
          expires_on?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          package_id?: string | null
          package_name: string
          payment_intent_id?: string | null
          price_paid_cents?: number
          processing_fee_cents?: number
          purchased_at?: string
          service_key: string
          sessions_total: number
          source?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by_user_id?: string | null
          expires_on?: string | null
          id?: string
          member_id?: string | null
          notes?: string | null
          package_id?: string | null
          package_name?: string
          payment_intent_id?: string | null
          price_paid_cents?: number
          processing_fee_cents?: number
          purchased_at?: string
          service_key?: string
          sessions_total?: number
          source?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_client_packages_package_id_fkey"
            columns: ["package_id"]
            isOneToOne: false
            referencedRelation: "spa_treatment_packages"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_facial_intakes: {
        Row: {
          accutane_past_year: boolean | null
          active_skin_details: string | null
          active_skin_issues: boolean | null
          allergies: string | null
          appointment_id: string
          consent_agreed: boolean
          created_at: string
          current_products: string | null
          date_of_birth: string | null
          full_name: string | null
          goals: string | null
          id: string
          medical_notes: string | null
          phone: string | null
          pregnant_or_breastfeeding: boolean | null
          recent_treatments: string | null
          retinoids_last_used: string | null
          signature_image: string | null
          signature_name: string | null
          signed_at: string | null
          skin_concerns: string[]
          skin_type: string | null
          updated_at: string
          user_id: string
          uses_retinoids: boolean | null
        }
        ComputedFields: never
        Insert: {
          accutane_past_year?: boolean | null
          active_skin_details?: string | null
          active_skin_issues?: boolean | null
          allergies?: string | null
          appointment_id: string
          consent_agreed?: boolean
          created_at?: string
          current_products?: string | null
          date_of_birth?: string | null
          full_name?: string | null
          goals?: string | null
          id?: string
          medical_notes?: string | null
          phone?: string | null
          pregnant_or_breastfeeding?: boolean | null
          recent_treatments?: string | null
          retinoids_last_used?: string | null
          signature_image?: string | null
          signature_name?: string | null
          signed_at?: string | null
          skin_concerns?: string[]
          skin_type?: string | null
          updated_at?: string
          user_id: string
          uses_retinoids?: boolean | null
        }
        Update: {
          accutane_past_year?: boolean | null
          active_skin_details?: string | null
          active_skin_issues?: boolean | null
          allergies?: string | null
          appointment_id?: string
          consent_agreed?: boolean
          created_at?: string
          current_products?: string | null
          date_of_birth?: string | null
          full_name?: string | null
          goals?: string | null
          id?: string
          medical_notes?: string | null
          phone?: string | null
          pregnant_or_breastfeeding?: boolean | null
          recent_treatments?: string | null
          retinoids_last_used?: string | null
          signature_image?: string | null
          signature_name?: string | null
          signed_at?: string | null
          skin_concerns?: string[]
          skin_type?: string | null
          updated_at?: string
          user_id?: string
          uses_retinoids?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_facial_intakes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_guest_checkout_rejections: {
        Row: {
          appointment_date: string | null
          appointment_time: string | null
          created_at: string
          guest_email: string | null
          guest_name: string | null
          guest_phone: string | null
          id: string
          message: string | null
          reason: string
          service_id: string | null
          signed_in: boolean
        }
        ComputedFields: never
        Insert: {
          appointment_date?: string | null
          appointment_time?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          message?: string | null
          reason: string
          service_id?: string | null
          signed_in?: boolean
        }
        Update: {
          appointment_date?: string | null
          appointment_time?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          guest_phone?: string | null
          id?: string
          message?: string | null
          reason?: string
          service_id?: string | null
          signed_in?: boolean
        }
        Relationships: []
      }
      spa_guest_checkouts: {
        Row: {
          access_expires_at: string
          access_hash: string
          amount_cents: number
          appointment_date: string
          appointment_id: string | null
          appointment_time: string
          availability_id: string
          booking_source_capture_id: string | null
          cleanup_minutes: number
          coupon_code: string | null
          coupon_kind: string | null
          covered_cents: number
          created_at: string
          decline_message: string | null
          deposit_cents: number
          duration_minutes: number
          email_access_hash: string | null
          expires_at: string
          guest_email: string
          guest_name: string
          guest_phone: string
          id: string
          member_price: number | null
          notes: string | null
          notified_at: string | null
          payment_choice: string
          payment_intent_id: string | null
          room_id: string | null
          service_id: string
          service_price: number
          setup_intent_id: string | null
          sms_opt_in: boolean
          staff_id: string | null
          status: string
          stop_reason: string | null
          swept_at: string | null
          treatment_zone_id: string | null
          user_id: string | null
          visit_type: string | null
          waiver_agreement_id: string | null
          waiver_name: string | null
          waiver_signed_at: string | null
        }
        ComputedFields: never
        Insert: {
          access_expires_at?: string
          access_hash: string
          amount_cents: number
          appointment_date: string
          appointment_id?: string | null
          appointment_time: string
          availability_id: string
          booking_source_capture_id?: string | null
          cleanup_minutes: number
          coupon_code?: string | null
          coupon_kind?: string | null
          covered_cents?: number
          created_at?: string
          decline_message?: string | null
          deposit_cents?: number
          duration_minutes: number
          email_access_hash?: string | null
          expires_at?: string
          guest_email: string
          guest_name: string
          guest_phone: string
          id: string
          member_price?: number | null
          notes?: string | null
          notified_at?: string | null
          payment_choice?: string
          payment_intent_id?: string | null
          room_id?: string | null
          service_id: string
          service_price: number
          setup_intent_id?: string | null
          sms_opt_in?: boolean
          staff_id?: string | null
          status?: string
          stop_reason?: string | null
          swept_at?: string | null
          treatment_zone_id?: string | null
          user_id?: string | null
          visit_type?: string | null
          waiver_agreement_id?: string | null
          waiver_name?: string | null
          waiver_signed_at?: string | null
        }
        Update: {
          access_expires_at?: string
          access_hash?: string
          amount_cents?: number
          appointment_date?: string
          appointment_id?: string | null
          appointment_time?: string
          availability_id?: string
          booking_source_capture_id?: string | null
          cleanup_minutes?: number
          coupon_code?: string | null
          coupon_kind?: string | null
          covered_cents?: number
          created_at?: string
          decline_message?: string | null
          deposit_cents?: number
          duration_minutes?: number
          email_access_hash?: string | null
          expires_at?: string
          guest_email?: string
          guest_name?: string
          guest_phone?: string
          id?: string
          member_price?: number | null
          notes?: string | null
          notified_at?: string | null
          payment_choice?: string
          payment_intent_id?: string | null
          room_id?: string | null
          service_id?: string
          service_price?: number
          setup_intent_id?: string | null
          sms_opt_in?: boolean
          staff_id?: string | null
          status?: string
          stop_reason?: string | null
          swept_at?: string | null
          treatment_zone_id?: string | null
          user_id?: string | null
          visit_type?: string | null
          waiver_agreement_id?: string | null
          waiver_name?: string | null
          waiver_signed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_guest_checkouts_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_guest_checkouts_treatment_zone_id_fkey"
            columns: ["treatment_zone_id"]
            isOneToOne: false
            referencedRelation: "spa_treatment_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_guest_sms_consent: {
        Row: {
          opted_in: boolean
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          opted_in?: boolean
          phone: string
          updated_at?: string
        }
        Update: {
          opted_in?: boolean
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      spa_intake_forms: {
        Row: {
          allergies: string | null
          appointment_id: string
          areas_to_avoid: string | null
          consent_signed: boolean
          consent_signed_at: string | null
          created_at: string
          focus_areas: string[] | null
          goals: string | null
          health_conditions: string[] | null
          id: string
          medications: string | null
          member_id: string | null
          pain_areas: string | null
          pain_level: number | null
          pregnancy_accommodations: string | null
          pregnancy_restrictions: string | null
          pregnancy_weeks: number | null
          pressure_preference: string | null
          prior_massage_experience: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allergies?: string | null
          appointment_id: string
          areas_to_avoid?: string | null
          consent_signed?: boolean
          consent_signed_at?: string | null
          created_at?: string
          focus_areas?: string[] | null
          goals?: string | null
          health_conditions?: string[] | null
          id?: string
          medications?: string | null
          member_id?: string | null
          pain_areas?: string | null
          pain_level?: number | null
          pregnancy_accommodations?: string | null
          pregnancy_restrictions?: string | null
          pregnancy_weeks?: number | null
          pressure_preference?: string | null
          prior_massage_experience?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string | null
          appointment_id?: string
          areas_to_avoid?: string | null
          consent_signed?: boolean
          consent_signed_at?: string | null
          created_at?: string
          focus_areas?: string[] | null
          goals?: string | null
          health_conditions?: string[] | null
          id?: string
          medications?: string | null
          member_id?: string | null
          pain_areas?: string | null
          pain_level?: number | null
          pregnancy_accommodations?: string | null
          pregnancy_restrictions?: string | null
          pregnancy_weeks?: number | null
          pressure_preference?: string | null
          prior_massage_experience?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_intake_forms_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_photo_consents: {
        Row: {
          appointment_id: string | null
          consent: boolean
          decided_at: string
          id: string
          service_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          consent: boolean
          decided_at?: string
          id?: string
          service_key: string
          user_id: string
        }
        Update: {
          appointment_id?: string | null
          consent?: boolean
          decided_at?: string
          id?: string
          service_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_photo_consents_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_policy_charges: {
        Row: {
          amount_cents: number
          appointment_id: string
          charged_at: string | null
          created_at: string
          id: string
          kind: string
          last_error: string | null
          member_id: string | null
          payment_intent_id: string | null
          processing_fee_cents: number | null
          resolved_by: string | null
          resolved_note: string | null
          status: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          appointment_id: string
          charged_at?: string | null
          created_at?: string
          id?: string
          kind: string
          last_error?: string | null
          member_id?: string | null
          payment_intent_id?: string | null
          processing_fee_cents?: number | null
          resolved_by?: string | null
          resolved_note?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_cents?: number
          appointment_id?: string
          charged_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          last_error?: string | null
          member_id?: string | null
          payment_intent_id?: string | null
          processing_fee_cents?: number | null
          resolved_by?: string | null
          resolved_note?: string | null
          status?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_policy_charges_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_request_booking_sources: {
        Row: {
          first_source: NonNullable<Json>
          latest_source: NonNullable<Json>
          request_id: string
        }
        ComputedFields: never
        Insert: {
          first_source: NonNullable<Json>
          latest_source: NonNullable<Json>
          request_id: string
        }
        Update: {
          first_source?: NonNullable<Json>
          latest_source?: NonNullable<Json>
          request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_request_booking_sources_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "spa_service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_review_tokens: {
        Row: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          created_at: string
          email_sent_at: string | null
          expires_at: string
          recipient_email: string | null
          recipient_name: string | null
          service_id_text: string | null
          service_id_uuid: string | null
          service_name: string | null
          therapist_id: string | null
          token: string
          used_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          created_at?: string
          email_sent_at?: string | null
          expires_at?: string
          recipient_email?: string | null
          recipient_name?: string | null
          service_id_text?: string | null
          service_id_uuid?: string | null
          service_name?: string | null
          therapist_id?: string | null
          token?: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          appointment_date?: string
          appointment_id?: string
          appointment_time?: string
          created_at?: string
          email_sent_at?: string | null
          expires_at?: string
          recipient_email?: string | null
          recipient_name?: string | null
          service_id_text?: string | null
          service_id_uuid?: string | null
          service_name?: string | null
          therapist_id?: string | null
          token?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_review_tokens_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_reviews: {
        Row: {
          appointment_id: string | null
          created_at: string
          id: string
          is_visible: boolean
          rating: number
          review_text: string | null
          reviewer_display_name: string | null
          reviewer_email: string | null
          service_id: string
          source: string
          therapist_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          rating: number
          review_text?: string | null
          reviewer_display_name?: string | null
          reviewer_email?: string | null
          service_id: string
          source?: string
          therapist_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          id?: string
          is_visible?: boolean
          rating?: number
          review_text?: string | null
          reviewer_display_name?: string | null
          reviewer_email?: string | null
          service_id?: string
          source?: string
          therapist_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_reviews_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_reviews_therapist_id_fkey"
            columns: ["therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_room_pairs: {
        Row: {
          appointment_a: string
          appointment_b: string
          appointment_date: string
          appointment_time: string
          approval_note: string
          approved_by: string | null
          cleanup_minutes: number
          created_at: string
          duration_minutes: number
          id: string
          room_id: string
          staff_a: string
          staff_b: string
        }
        ComputedFields: never
        Insert: {
          appointment_a: string
          appointment_b: string
          appointment_date: string
          appointment_time: string
          approval_note: string
          approved_by?: string | null
          cleanup_minutes?: number
          created_at?: string
          duration_minutes: number
          id?: string
          room_id: string
          staff_a: string
          staff_b: string
        }
        Update: {
          appointment_a?: string
          appointment_b?: string
          appointment_date?: string
          appointment_time?: string
          approval_note?: string
          approved_by?: string | null
          cleanup_minutes?: number
          created_at?: string
          duration_minutes?: number
          id?: string
          room_id?: string
          staff_a?: string
          staff_b?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_room_pairs_appointment_a_fkey"
            columns: ["appointment_a"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_room_pairs_appointment_b_fkey"
            columns: ["appointment_b"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_room_pairs_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "spa_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_room_pairs_staff_a_fkey"
            columns: ["staff_a"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_room_pairs_staff_b_fkey"
            columns: ["staff_b"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_rooms: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          room_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          room_type?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          room_type?: string
        }
        Relationships: []
      }
      spa_schedule_closures: {
        Row: {
          closure_date: string
          created_at: string
          end_time: string
          exempt_appointment_id: string | null
          exempt_schedule: Json | null
          id: string
          note: string
          start_time: string
          therapist_id: string | null
        }
        ComputedFields: never
        Insert: {
          closure_date: string
          created_at?: string
          end_time?: string
          exempt_appointment_id?: string | null
          exempt_schedule?: Json | null
          id?: string
          note?: string
          start_time?: string
          therapist_id?: string | null
        }
        Update: {
          closure_date?: string
          created_at?: string
          end_time?: string
          exempt_appointment_id?: string | null
          exempt_schedule?: Json | null
          id?: string
          note?: string
          start_time?: string
          therapist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_schedule_closures_exempt_appointment_id_fkey"
            columns: ["exempt_appointment_id"]
            isOneToOne: false
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_schedule_closures_therapist_id_fkey"
            columns: ["therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_screening_questions: {
        Row: {
          answer_type: string
          created_at: string
          detail_on: string[]
          detail_prompt: string | null
          exclusive_option: string | null
          hold_on: string[]
          id: string
          is_active: boolean
          is_required: boolean
          options: string[] | null
          parent_id: string | null
          prompt: string
          review_on: string[]
          section: string
          service_key: string
          show_when: string[] | null
          sort_order: number
          title: string | null
          updated_at: string
          zone_ids: string[] | null
        }
        ComputedFields: never
        Insert: {
          answer_type: string
          created_at?: string
          detail_on?: string[]
          detail_prompt?: string | null
          exclusive_option?: string | null
          hold_on?: string[]
          id?: string
          is_active?: boolean
          is_required?: boolean
          options?: string[] | null
          parent_id?: string | null
          prompt: string
          review_on?: string[]
          section?: string
          service_key: string
          show_when?: string[] | null
          sort_order?: number
          title?: string | null
          updated_at?: string
          zone_ids?: string[] | null
        }
        Update: {
          answer_type?: string
          created_at?: string
          detail_on?: string[]
          detail_prompt?: string | null
          exclusive_option?: string | null
          hold_on?: string[]
          id?: string
          is_active?: boolean
          is_required?: boolean
          options?: string[] | null
          parent_id?: string | null
          prompt?: string
          review_on?: string[]
          section?: string
          service_key?: string
          show_when?: string[] | null
          sort_order?: number
          title?: string | null
          updated_at?: string
          zone_ids?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_screening_questions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "spa_screening_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_screening_reviews: {
        Row: {
          decision: string
          id: string
          intake_id: string
          note: string
          reviewed_at: string
          reviewed_by: string
          reviewer_name: string | null
        }
        ComputedFields: never
        Insert: {
          decision: string
          id?: string
          intake_id: string
          note: string
          reviewed_at?: string
          reviewed_by?: string
          reviewer_name?: string | null
        }
        Update: {
          decision?: string
          id?: string
          intake_id?: string
          note?: string
          reviewed_at?: string
          reviewed_by?: string
          reviewer_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_screening_reviews_intake_id_fkey"
            columns: ["intake_id"]
            isOneToOne: false
            referencedRelation: "spa_sculpt_intakes"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_sculpt_consents: {
        Row: {
          acknowledgements: NonNullable<Json>
          appointment_id: string
          consent_agreed: boolean
          consent_version: string
          id: string
          member_id: string | null
          printed_name: string
          provider_ack_at: string | null
          provider_ack_by: string | null
          provider_ack_name: string | null
          service_key: string
          signature_image: string
          signed_at: string
          signed_on: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          acknowledgements?: NonNullable<Json>
          appointment_id: string
          consent_agreed?: boolean
          consent_version: string
          id?: string
          member_id?: string | null
          printed_name: string
          provider_ack_at?: string | null
          provider_ack_by?: string | null
          provider_ack_name?: string | null
          service_key?: string
          signature_image: string
          signed_at?: string
          signed_on: string
          updated_at?: string
          user_id: string
        }
        Update: {
          acknowledgements?: NonNullable<Json>
          appointment_id?: string
          consent_agreed?: boolean
          consent_version?: string
          id?: string
          member_id?: string | null
          printed_name?: string
          provider_ack_at?: string | null
          provider_ack_by?: string | null
          provider_ack_name?: string | null
          service_key?: string
          signature_image?: string
          signed_at?: string
          signed_on?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_sculpt_consents_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_sculpt_intakes: {
        Row: {
          answers: NonNullable<Json>
          answers_snapshot: NonNullable<Json>
          appointment_id: string
          id: string
          member_id: string | null
          screening_level: string
          service_key: string
          submitted_at: string
          updated_at: string
          user_id: string
          zone_name: string | null
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          answers_snapshot?: NonNullable<Json>
          appointment_id: string
          id?: string
          member_id?: string | null
          screening_level?: string
          service_key?: string
          submitted_at?: string
          updated_at?: string
          user_id: string
          zone_name?: string | null
        }
        Update: {
          answers?: NonNullable<Json>
          answers_snapshot?: NonNullable<Json>
          appointment_id?: string
          id?: string
          member_id?: string | null
          screening_level?: string
          service_key?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
          zone_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_sculpt_intakes_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_sculpt_progress: {
        Row: {
          appointment_id: string
          client_package_id: string | null
          client_response: string | null
          created_at: string
          id: string
          measurements: NonNullable<Json>
          modalities: string[]
          provider_notes: string | null
          recorded_by: string | null
          recorded_by_name: string | null
          recorded_on: string
          service_key: string
          treatment_number: number | null
          updated_at: string
          user_id: string | null
          zone_name: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          client_package_id?: string | null
          client_response?: string | null
          created_at?: string
          id?: string
          measurements?: NonNullable<Json>
          modalities?: string[]
          provider_notes?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
          recorded_on: string
          service_key?: string
          treatment_number?: number | null
          updated_at?: string
          user_id?: string | null
          zone_name?: string | null
        }
        Update: {
          appointment_id?: string
          client_package_id?: string | null
          client_response?: string | null
          created_at?: string
          id?: string
          measurements?: NonNullable<Json>
          modalities?: string[]
          provider_notes?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
          recorded_on?: string
          service_key?: string
          treatment_number?: number | null
          updated_at?: string
          user_id?: string | null
          zone_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_sculpt_progress_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "spa_appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_sculpt_progress_photos: {
        Row: {
          created_at: string
          id: string
          progress_id: string
          storage_path: string
          uploaded_by: string | null
          user_id: string
          view_label: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          progress_id: string
          storage_path: string
          uploaded_by?: string | null
          user_id: string
          view_label?: string
        }
        Update: {
          created_at?: string
          id?: string
          progress_id?: string
          storage_path?: string
          uploaded_by?: string | null
          user_id?: string
          view_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_sculpt_progress_photos_progress_id_fkey"
            columns: ["progress_id"]
            isOneToOne: false
            referencedRelation: "spa_sculpt_progress"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_service_addons: {
        Row: {
          applicable_categories: string[] | null
          created_at: string
          description: string | null
          duration_minutes: number
          id: string
          is_active: boolean
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          applicable_categories?: string[] | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name: string
          price?: number
        }
        Update: {
          applicable_categories?: string[] | null
          created_at?: string
          description?: string | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          name?: string
          price?: number
        }
        Relationships: []
      }
      spa_service_availability: {
        Row: {
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean
          max_bookings: number
          room_id: string | null
          service_id: string
          specific_date: string | null
          start_time: string
          starts_on: string | null
          therapist_id: string | null
        }
        ComputedFields: never
        Insert: {
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean
          max_bookings?: number
          room_id?: string | null
          service_id: string
          specific_date?: string | null
          start_time: string
          starts_on?: string | null
          therapist_id?: string | null
        }
        Update: {
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean
          max_bookings?: number
          room_id?: string | null
          service_id?: string
          specific_date?: string | null
          start_time?: string
          starts_on?: string | null
          therapist_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_service_availability_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "spa_rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_service_availability_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "spa_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_service_availability_therapist_id_fkey"
            columns: ["therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_service_requests: {
        Row: {
          alt_date: string | null
          alt_time: string | null
          appointment_id: string | null
          assigned_therapist_id: string | null
          booking_source_capture_id: string | null
          created_at: string
          email: string
          handled_at: string | null
          handled_by: string | null
          id: string
          message: string | null
          name: string
          notified_at: string | null
          phone: string | null
          preferred_time: string | null
          requested_date: string | null
          requested_time: string | null
          service_category: string
          service_name: string
          status: string
          treatment_zone_id: string | null
          treatment_zone_name: string | null
        }
        ComputedFields: never
        Insert: {
          alt_date?: string | null
          alt_time?: string | null
          appointment_id?: string | null
          assigned_therapist_id?: string | null
          booking_source_capture_id?: string | null
          created_at?: string
          email: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          message?: string | null
          name: string
          notified_at?: string | null
          phone?: string | null
          preferred_time?: string | null
          requested_date?: string | null
          requested_time?: string | null
          service_category: string
          service_name: string
          status?: string
          treatment_zone_id?: string | null
          treatment_zone_name?: string | null
        }
        Update: {
          alt_date?: string | null
          alt_time?: string | null
          appointment_id?: string | null
          assigned_therapist_id?: string | null
          booking_source_capture_id?: string | null
          created_at?: string
          email?: string
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          message?: string | null
          name?: string
          notified_at?: string | null
          phone?: string | null
          preferred_time?: string | null
          requested_date?: string | null
          requested_time?: string | null
          service_category?: string
          service_name?: string
          status?: string
          treatment_zone_id?: string | null
          treatment_zone_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "spa_service_requests_assigned_therapist_id_fkey"
            columns: ["assigned_therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_service_requests_treatment_zone_id_fkey"
            columns: ["treatment_zone_id"]
            isOneToOne: false
            referencedRelation: "spa_treatment_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_services: {
        Row: {
          category: string
          cleanup_minutes: number
          created_at: string
          description: string | null
          display_order: number | null
          duration_minutes: number
          id: string
          is_active: boolean
          late_cancel_fee_cents: number | null
          member_price: number | null
          name: string
          popular: boolean | null
          preparation: Json | null
          price: number
          public_menu: boolean
          requires_intake_form: boolean | null
          service_key: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          cleanup_minutes?: number
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          late_cancel_fee_cents?: number | null
          member_price?: number | null
          name: string
          popular?: boolean | null
          preparation?: Json | null
          price: number
          public_menu?: boolean
          requires_intake_form?: boolean | null
          service_key?: string | null
          updated_at?: string
        }
        Update: {
          category?: string
          cleanup_minutes?: number
          created_at?: string
          description?: string | null
          display_order?: number | null
          duration_minutes?: number
          id?: string
          is_active?: boolean
          late_cancel_fee_cents?: number | null
          member_price?: number | null
          name?: string
          popular?: boolean | null
          preparation?: Json | null
          price?: number
          public_menu?: boolean
          requires_intake_form?: boolean | null
          service_key?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      spa_setup_settings: {
        Row: {
          alert_user_ids: string[]
          auto_client_messages: boolean
          id: boolean
          owner_alerts: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          alert_user_ids?: string[]
          auto_client_messages?: boolean
          id?: boolean
          owner_alerts?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          alert_user_ids?: string[]
          auto_client_messages?: boolean
          id?: boolean
          owner_alerts?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      spa_therapist_blocks: {
        Row: {
          block_date: string
          created_at: string
          end_time: string
          id: string
          note: string
          start_time: string
          therapist_id: string
        }
        ComputedFields: never
        Insert: {
          block_date: string
          created_at?: string
          end_time: string
          id?: string
          note?: string
          start_time: string
          therapist_id: string
        }
        Update: {
          block_date?: string
          created_at?: string
          end_time?: string
          id?: string
          note?: string
          start_time?: string
          therapist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_therapist_blocks_therapist_id_fkey"
            columns: ["therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_therapist_services: {
        Row: {
          id: string
          service_id: string
          therapist_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          service_id: string
          therapist_id: string
        }
        Update: {
          id?: string
          service_id?: string
          therapist_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "spa_therapist_services_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "spa_services"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "spa_therapist_services_therapist_id_fkey"
            columns: ["therapist_id"]
            isOneToOne: false
            referencedRelation: "spa_therapists"
            referencedColumns: ["id"]
          },
        ]
      }
      spa_therapists: {
        Row: {
          bio: string | null
          created_at: string
          email: string | null
          full_name: string
          hourly_rate: number
          id: string
          is_active: boolean
          phone: string | null
          photo_url: string | null
          specialties: string[] | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          hourly_rate?: number
          id?: string
          is_active?: boolean
          phone?: string | null
          photo_url?: string | null
          specialties?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          hourly_rate?: number
          id?: string
          is_active?: boolean
          phone?: string | null
          photo_url?: string | null
          specialties?: string[] | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      spa_treatment_packages: {
        Row: {
          created_at: string
          display_order: number
          expires_after_days: number | null
          expires_after_months: number | null
          id: string
          is_active: boolean
          is_recommended: boolean
          member_price_cents: number | null
          name: string
          payment_plan_available: boolean
          price_cents: number
          service_key: string
          session_count: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          expires_after_days?: number | null
          expires_after_months?: number | null
          id?: string
          is_active?: boolean
          is_recommended?: boolean
          member_price_cents?: number | null
          name: string
          payment_plan_available?: boolean
          price_cents: number
          service_key: string
          session_count: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          expires_after_days?: number | null
          expires_after_months?: number | null
          id?: string
          is_active?: boolean
          is_recommended?: boolean
          member_price_cents?: number | null
          name?: string
          payment_plan_available?: boolean
          price_cents?: number
          service_key?: string
          session_count?: number
          updated_at?: string
        }
        Relationships: []
      }
      spa_treatment_zones: {
        Row: {
          booking_mode: string
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          service_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          booking_mode?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          service_key: string
          updated_at?: string
        }
        Update: {
          booking_mode?: string
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          service_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      sponsored_ending_notices: {
        Row: {
          claimed_at: string
          end_date: string
          member_id: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          end_date: string
          member_id: string
          sent_at?: string | null
        }
        Update: {
          claimed_at?: string
          end_date?: string
          member_id?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sponsored_ending_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_ending_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sponsored_ending_notices_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_channels: {
        Row: {
          channel_type: Database["public"]["Enums"]["channel_type"]
          created_at: string
          created_by: string
          id: string
          member_ids: string[] | null
          name: string
          visible_to_roles: Database["public"]["Enums"]["app_role"][] | null
        }
        ComputedFields: never
        Insert: {
          channel_type?: Database["public"]["Enums"]["channel_type"]
          created_at?: string
          created_by: string
          id?: string
          member_ids?: string[] | null
          name: string
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
        }
        Update: {
          channel_type?: Database["public"]["Enums"]["channel_type"]
          created_at?: string
          created_by?: string
          id?: string
          member_ids?: string[] | null
          name?: string
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
        }
        Relationships: []
      }
      staff_coverage_rules: {
        Row: {
          created_at: string
          created_by: string | null
          day_of_week: number
          department: string
          end_time: string
          id: string
          is_active: boolean
          min_staff: number
          notes: string | null
          start_time: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day_of_week: number
          department: string
          end_time: string
          id?: string
          is_active?: boolean
          min_staff?: number
          notes?: string | null
          start_time: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          department?: string
          end_time?: string
          id?: string
          is_active?: boolean
          min_staff?: number
          notes?: string | null
          start_time?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_event_participants: {
        Row: {
          enabled: boolean
          granted_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          enabled?: boolean
          granted_at?: string
          user_id: string
        }
        Update: {
          enabled?: boolean
          granted_at?: string
          user_id?: string
        }
        Relationships: []
      }
      staff_instant_alert_recipients: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          label: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          label: string
          phone: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          label?: string
          phone?: string
        }
        Relationships: []
      }
      staff_invites: {
        Row: {
          claimed_at: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          invited_by: string | null
          last_name: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          status: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          status?: string
        }
        Update: {
          claimed_at?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          invited_by?: string | null
          last_name?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          status?: string
        }
        Relationships: []
      }
      staff_messages: {
        Row: {
          channel_id: string
          created_at: string
          id: string
          is_read_by: string[] | null
          message_body: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          id?: string
          is_read_by?: string[] | null
          message_body: string
          sender_id: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          id?: string
          is_read_by?: string[] | null
          message_body?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_messages_channel_id_fkey"
            columns: ["channel_id"]
            isOneToOne: false
            referencedRelation: "staff_channels"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_notes: {
        Row: {
          content: string
          created_at: string
          created_by: string
          id: string
          is_pinned: boolean
          title: string
          updated_at: string
          visibility: Database["public"]["Enums"]["note_visibility"]
          visible_to_roles: Database["public"]["Enums"]["app_role"][] | null
          visible_to_users: string[] | null
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          created_by: string
          id?: string
          is_pinned?: boolean
          title: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["note_visibility"]
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
          visible_to_users?: string[] | null
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string
          id?: string
          is_pinned?: boolean
          title?: string
          updated_at?: string
          visibility?: Database["public"]["Enums"]["note_visibility"]
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
          visible_to_users?: string[] | null
        }
        Relationships: []
      }
      staff_pay_rates: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string | null
          hourly_rate: number
          id: string
          notes: string | null
          person_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          hourly_rate?: number
          id?: string
          notes?: string | null
          person_key: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string | null
          hourly_rate?: number
          id?: string
          notes?: string | null
          person_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_pin_attempts: {
        Row: {
          attempted_at: string
          device_label: string
          id: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          device_label: string
          id?: string
          success?: boolean
        }
        Update: {
          attempted_at?: string
          device_label?: string
          id?: string
          success?: boolean
        }
        Relationships: []
      }
      staff_pins: {
        Row: {
          pin_hash: string
          updated_at: string
          updated_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          pin_hash: string
          updated_at?: string
          updated_by?: string | null
          user_id: string
        }
        Update: {
          pin_hash?: string
          updated_at?: string
          updated_by?: string | null
          user_id?: string
        }
        Relationships: []
      }
      staff_placeholders: {
        Row: {
          archived: boolean
          created_at: string
          created_by: string | null
          email: string | null
          first_name: string
          id: string
          last_name: string
          notes: string | null
          phone: string | null
          roles: Database["public"]["Enums"]["app_role"][]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          first_name: string
          id?: string
          last_name: string
          notes?: string | null
          phone?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          updated_at?: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          created_by?: string | null
          email?: string | null
          first_name?: string
          id?: string
          last_name?: string
          notes?: string | null
          phone?: string | null
          roles?: Database["public"]["Enums"]["app_role"][]
          updated_at?: string
        }
        Relationships: []
      }
      staff_schedule_profiles: {
        Row: {
          color: string | null
          created_at: string
          created_by: string | null
          default_availability: NonNullable<Json>
          departments: string[]
          display_name: string | null
          email: string | null
          id: string
          is_active: boolean
          notes: string | null
          person_key: string
          phone: string | null
          placeholder_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          default_availability?: NonNullable<Json>
          departments?: string[]
          display_name?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          person_key: string
          phone?: string | null
          placeholder_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          color?: string | null
          created_at?: string
          created_by?: string | null
          default_availability?: NonNullable<Json>
          departments?: string[]
          display_name?: string | null
          email?: string | null
          id?: string
          is_active?: boolean
          notes?: string | null
          person_key?: string
          phone?: string | null
          placeholder_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_schedule_profiles_placeholder_id_fkey"
            columns: ["placeholder_id"]
            isOneToOne: false
            referencedRelation: "staff_placeholders"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shift_clock_edits: {
        Row: {
          created_at: string
          edited_by: string
          id: string
          new_clock_in_at: string | null
          new_clock_out_at: string | null
          old_clock_in_at: string | null
          old_clock_out_at: string | null
          reason: string
          shift_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          edited_by: string
          id?: string
          new_clock_in_at?: string | null
          new_clock_out_at?: string | null
          old_clock_in_at?: string | null
          old_clock_out_at?: string | null
          reason: string
          shift_id: string
        }
        Update: {
          created_at?: string
          edited_by?: string
          id?: string
          new_clock_in_at?: string | null
          new_clock_out_at?: string | null
          old_clock_in_at?: string | null
          old_clock_out_at?: string | null
          reason?: string
          shift_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shift_clock_edits_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shift_clocks"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shift_clocks: {
        Row: {
          admin_adjusted: boolean
          auto_closed: boolean
          clock_in_at: string
          clock_in_ip: string | null
          clock_out_at: string | null
          clock_out_ip: string | null
          created_at: string
          department: string
          device_label: string | null
          id: string
          notes: string | null
          staff_user_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_adjusted?: boolean
          auto_closed?: boolean
          clock_in_at?: string
          clock_in_ip?: string | null
          clock_out_at?: string | null
          clock_out_ip?: string | null
          created_at?: string
          department?: string
          device_label?: string | null
          id?: string
          notes?: string | null
          staff_user_id: string
          updated_at?: string
        }
        Update: {
          admin_adjusted?: boolean
          auto_closed?: boolean
          clock_in_at?: string
          clock_in_ip?: string | null
          clock_out_at?: string | null
          clock_out_ip?: string | null
          created_at?: string
          department?: string
          device_label?: string | null
          id?: string
          notes?: string | null
          staff_user_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_shift_templates: {
        Row: {
          created_at: string
          created_by: string | null
          day_of_week: number
          department: string | null
          effective_from: string | null
          effective_to: string | null
          end_time: string
          id: string
          is_active: boolean
          notes: string | null
          person_name: string | null
          person_ref: string | null
          position: string | null
          start_time: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          day_of_week: number
          department?: string | null
          effective_from?: string | null
          effective_to?: string | null
          end_time: string
          id?: string
          is_active?: boolean
          notes?: string | null
          person_name?: string | null
          person_ref?: string | null
          position?: string | null
          start_time: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          day_of_week?: number
          department?: string | null
          effective_from?: string | null
          effective_to?: string | null
          end_time?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          person_name?: string | null
          person_ref?: string | null
          position?: string | null
          start_time?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      staff_shifts: {
        Row: {
          break_minutes: number
          created_at: string
          created_by: string | null
          department: string | null
          end_time: string
          id: string
          notes: string | null
          person_name: string | null
          person_ref: string | null
          position: string | null
          published_at: string | null
          shift_date: string
          start_time: string
          status: Database["public"]["Enums"]["staff_shift_status"]
          template_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          break_minutes?: number
          created_at?: string
          created_by?: string | null
          department?: string | null
          end_time: string
          id?: string
          notes?: string | null
          person_name?: string | null
          person_ref?: string | null
          position?: string | null
          published_at?: string | null
          shift_date: string
          start_time: string
          status?: Database["public"]["Enums"]["staff_shift_status"]
          template_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          break_minutes?: number
          created_at?: string
          created_by?: string | null
          department?: string | null
          end_time?: string
          id?: string
          notes?: string | null
          person_name?: string | null
          person_ref?: string | null
          position?: string | null
          published_at?: string | null
          shift_date?: string
          start_time?: string
          status?: Database["public"]["Enums"]["staff_shift_status"]
          template_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_shifts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "staff_shift_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_tasks: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          created_at: string
          created_by: string
          description: string | null
          due_date: string | null
          id: string
          priority: Database["public"]["Enums"]["task_priority"]
          status: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at: string
          visible_to_roles: Database["public"]["Enums"]["app_role"][] | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title: string
          updated_at?: string
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: Database["public"]["Enums"]["task_priority"]
          status?: Database["public"]["Enums"]["task_status"]
          title?: string
          updated_at?: string
          visible_to_roles?: Database["public"]["Enums"]["app_role"][] | null
        }
        Relationships: []
      }
      staff_time_off_requests: {
        Row: {
          created_at: string
          end_date: string
          id: string
          notes: string | null
          reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          start_date: string
          status: Database["public"]["Enums"]["staff_time_off_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date: string
          id?: string
          notes?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date: string
          status?: Database["public"]["Enums"]["staff_time_off_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          end_date?: string
          id?: string
          notes?: string | null
          reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["staff_time_off_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      subscription_status_history: {
        Row: {
          change_reason: string | null
          changed_by: string | null
          created_at: string | null
          id: string
          member_id: string | null
          new_status: string
          old_status: string | null
          stripe_event_id: string | null
        }
        ComputedFields: never
        Insert: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          member_id?: string | null
          new_status: string
          old_status?: string | null
          stripe_event_id?: string | null
        }
        Update: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string | null
          id?: string
          member_id?: string | null
          new_status?: string
          old_status?: string | null
          stripe_event_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_status_history_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_status_history_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_status_history_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      support_acknowledgements: {
        Row: {
          attempts: number
          claimed_at: string
          closed_key: string
          conversation_id: string
          id: string
          last_error: string | null
          provider_id: string | null
          reply_message_id: string | null
          resolve_requested: boolean
          sent_at: string | null
          source_message_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string
          closed_key: string
          conversation_id: string
          id?: string
          last_error?: string | null
          provider_id?: string | null
          reply_message_id?: string | null
          resolve_requested?: boolean
          sent_at?: string | null
          source_message_id: string
          status?: string
        }
        Update: {
          attempts?: number
          claimed_at?: string
          closed_key?: string
          conversation_id?: string
          id?: string
          last_error?: string | null
          provider_id?: string | null
          reply_message_id?: string | null
          resolve_requested?: boolean
          sent_at?: string | null
          source_message_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_acknowledgements_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "email_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_acknowledgements_reply_message_id_fkey"
            columns: ["reply_message_id"]
            isOneToOne: false
            referencedRelation: "email_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_acknowledgements_source_message_id_fkey"
            columns: ["source_message_id"]
            isOneToOne: false
            referencedRelation: "email_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      system_config: {
        Row: {
          created_at: string
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          created_at?: string
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      training_requests: {
        Row: {
          admin_notes: string | null
          alt_date: string | null
          alt_note: string | null
          alt_time: string | null
          alt_trainer_id: string | null
          appointment_id: string | null
          client_note: string | null
          client_user_id: string | null
          confirmation_outcome: string | null
          confirmed_starts_at: string | null
          confirmed_trainer_id: string | null
          converted_at: string | null
          converted_by: string | null
          created_at: string
          decline_reason: string | null
          earliest_time: string | null
          email: string
          experience_level: string | null
          flexibility: string
          flexibility_note: string | null
          full_name: string
          goals: string | null
          id: string
          is_member: boolean
          latest_time: string | null
          offered_at: string | null
          offered_by: string | null
          origin: string
          phone: string
          preferred_date: string | null
          preferred_time: string | null
          preferred_times: string | null
          pt_session_type_id: string | null
          request_kind: string
          request_status: string
          requested_slot_at: string | null
          requested_trainer_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          service: string
          status: string
          submitted_by_user_id: string | null
          updated_at: string
          pt_request_can_act: boolean | null
        }
        ComputedFields: "pt_request_can_act"
        Insert: {
          admin_notes?: string | null
          alt_date?: string | null
          alt_note?: string | null
          alt_time?: string | null
          alt_trainer_id?: string | null
          appointment_id?: string | null
          client_note?: string | null
          client_user_id?: string | null
          confirmation_outcome?: string | null
          confirmed_starts_at?: string | null
          confirmed_trainer_id?: string | null
          converted_at?: string | null
          converted_by?: string | null
          created_at?: string
          decline_reason?: string | null
          earliest_time?: string | null
          email: string
          experience_level?: string | null
          flexibility?: string
          flexibility_note?: string | null
          full_name: string
          goals?: string | null
          id?: string
          is_member?: boolean
          latest_time?: string | null
          offered_at?: string | null
          offered_by?: string | null
          origin?: string
          phone: string
          preferred_date?: string | null
          preferred_time?: string | null
          preferred_times?: string | null
          pt_session_type_id?: string | null
          request_kind?: string
          request_status?: string
          requested_slot_at?: string | null
          requested_trainer_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service: string
          status?: string
          submitted_by_user_id?: string | null
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          alt_date?: string | null
          alt_note?: string | null
          alt_time?: string | null
          alt_trainer_id?: string | null
          appointment_id?: string | null
          client_note?: string | null
          client_user_id?: string | null
          confirmation_outcome?: string | null
          confirmed_starts_at?: string | null
          confirmed_trainer_id?: string | null
          converted_at?: string | null
          converted_by?: string | null
          created_at?: string
          decline_reason?: string | null
          earliest_time?: string | null
          email?: string
          experience_level?: string | null
          flexibility?: string
          flexibility_note?: string | null
          full_name?: string
          goals?: string | null
          id?: string
          is_member?: boolean
          latest_time?: string | null
          offered_at?: string | null
          offered_by?: string | null
          origin?: string
          phone?: string
          preferred_date?: string | null
          preferred_time?: string | null
          preferred_times?: string | null
          pt_session_type_id?: string | null
          request_kind?: string
          request_status?: string
          requested_slot_at?: string | null
          requested_trainer_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          service?: string
          status?: string
          submitted_by_user_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_requests_alt_trainer_id_fkey"
            columns: ["alt_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_alt_trainer_id_fkey"
            columns: ["alt_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_alt_trainer_id_fkey"
            columns: ["alt_trainer_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "pt_appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_pt_session_type_id_fkey"
            columns: ["pt_session_type_id"]
            isOneToOne: false
            referencedRelation: "pt_session_types"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_requested_trainer_id_fkey"
            columns: ["requested_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructor_public_profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_requested_trainer_id_fkey"
            columns: ["requested_trainer_id"]
            isOneToOne: false
            referencedRelation: "instructors"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_requests_requested_trainer_id_fkey"
            columns: ["requested_trainer_id"]
            isOneToOne: false
            referencedRelation: "public_instructors_view"
            referencedColumns: ["id"]
          },
        ]
      }
      unexpected_signout_log: {
        Row: {
          created_at: string
          happened_at: string
          id: string
          reason: string
          route: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          happened_at: string
          id?: string
          reason: string
          route?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          happened_at?: string
          id?: string
          reason?: string
          route?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      user_class_achievements: {
        Row: {
          achievement_kind: string
          awarded_at: string
          celebrated_at: string | null
          class_type_id: string | null
          id: string
          milestone: number | null
          total_at_award: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          achievement_kind: string
          awarded_at?: string
          celebrated_at?: string | null
          class_type_id?: string | null
          id?: string
          milestone?: number | null
          total_at_award?: number | null
          user_id: string
        }
        Update: {
          achievement_kind?: string
          awarded_at?: string
          celebrated_at?: string | null
          class_type_id?: string | null
          id?: string
          milestone?: number | null
          total_at_award?: number | null
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          assigned_at: string | null
          assigned_by: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          assigned_at?: string | null
          assigned_by?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      workout_day_checkins: {
        Row: {
          check_date: string
          energy: number | null
          habits: NonNullable<Json>
          id: string
          mood: number | null
          note: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          check_date: string
          energy?: number | null
          habits?: NonNullable<Json>
          id?: string
          mood?: number | null
          note?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          check_date?: string
          energy?: number | null
          habits?: NonNullable<Json>
          id?: string
          mood?: number | null
          note?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_logs: {
        Row: {
          calories_burned: number | null
          created_at: string | null
          duration_minutes: number | null
          exercises: Json | null
          id: string
          logged_at: string | null
          member_id: string
          notes: string | null
          user_id: string
          workout_type: string
        }
        ComputedFields: never
        Insert: {
          calories_burned?: number | null
          created_at?: string | null
          duration_minutes?: number | null
          exercises?: Json | null
          id?: string
          logged_at?: string | null
          member_id: string
          notes?: string | null
          user_id: string
          workout_type: string
        }
        Update: {
          calories_burned?: number | null
          created_at?: string | null
          duration_minutes?: number | null
          exercises?: Json | null
          id?: string
          logged_at?: string | null
          member_id?: string
          notes?: string | null
          user_id?: string
          workout_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_logs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_plan_entries: {
        Row: {
          activity_key: string | null
          category: string
          class_session_id: string | null
          completed_at: string | null
          created_at: string
          duration_min: number | null
          id: string
          label: string | null
          notes: string | null
          plan_date: string
          reminder_at: string | null
          reminder_offset_min: number | null
          reminder_sent_at: string | null
          sort_order: number
          start_time: string | null
          status: string
          template_id: string | null
          updated_at: string
          user_id: string
          workout_log_id: string | null
        }
        ComputedFields: never
        Insert: {
          activity_key?: string | null
          category?: string
          class_session_id?: string | null
          completed_at?: string | null
          created_at?: string
          duration_min?: number | null
          id?: string
          label?: string | null
          notes?: string | null
          plan_date: string
          reminder_at?: string | null
          reminder_offset_min?: number | null
          reminder_sent_at?: string | null
          sort_order?: number
          start_time?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
          user_id: string
          workout_log_id?: string | null
        }
        Update: {
          activity_key?: string | null
          category?: string
          class_session_id?: string | null
          completed_at?: string | null
          created_at?: string
          duration_min?: number | null
          id?: string
          label?: string | null
          notes?: string | null
          plan_date?: string
          reminder_at?: string | null
          reminder_offset_min?: number | null
          reminder_sent_at?: string | null
          sort_order?: number
          start_time?: string | null
          status?: string
          template_id?: string | null
          updated_at?: string
          user_id?: string
          workout_log_id?: string | null
        }
        Relationships: []
      }
      workout_programs: {
        Row: {
          ai_reasoning: string | null
          completed_at: string | null
          created_at: string
          current_week: number | null
          days_per_week: number
          difficulty: string | null
          duration_weeks: number
          id: string
          is_active: boolean | null
          member_id: string
          program_name: string
          program_type: string
          progression_style: string | null
          split_type: string | null
          started_at: string | null
          target_body_parts: string[] | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_reasoning?: string | null
          completed_at?: string | null
          created_at?: string
          current_week?: number | null
          days_per_week: number
          difficulty?: string | null
          duration_weeks?: number
          id?: string
          is_active?: boolean | null
          member_id: string
          program_name: string
          program_type: string
          progression_style?: string | null
          split_type?: string | null
          started_at?: string | null
          target_body_parts?: string[] | null
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_reasoning?: string | null
          completed_at?: string | null
          created_at?: string
          current_week?: number | null
          days_per_week?: number
          difficulty?: string | null
          duration_weeks?: number
          id?: string
          is_active?: boolean | null
          member_id?: string
          program_name?: string
          program_type?: string
          progression_style?: string | null
          split_type?: string | null
          started_at?: string | null
          target_body_parts?: string[] | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_programs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_programs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_programs_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_reminder_prefs: {
        Row: {
          daily_summary: boolean
          next_summary_at: string | null
          summary_time: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          daily_summary?: boolean
          next_summary_at?: string | null
          summary_time?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          daily_summary?: boolean
          next_summary_at?: string | null
          summary_time?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_reminder_sends: {
        Row: {
          dedupe_key: string
          id: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dedupe_key: string
          id?: string
          sent_at?: string
          user_id: string
        }
        Update: {
          dedupe_key?: string
          id?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_sessions_in_progress: {
        Row: {
          state: NonNullable<Json>
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          state: NonNullable<Json>
          updated_at?: string
          user_id: string
        }
        Update: {
          state?: NonNullable<Json>
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      workout_templates: {
        Row: {
          created_at: string
          estimated_duration_minutes: number | null
          exercises: Json | null
          id: string
          is_favorite: boolean
          member_id: string
          notes: string | null
          template_name: string
          times_used: number
          updated_at: string
          user_id: string
          workout_type: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estimated_duration_minutes?: number | null
          exercises?: Json | null
          id?: string
          is_favorite?: boolean
          member_id: string
          notes?: string | null
          template_name: string
          times_used?: number
          updated_at?: string
          user_id: string
          workout_type?: string | null
        }
        Update: {
          created_at?: string
          estimated_duration_minutes?: number | null
          exercises?: Json | null
          id?: string
          is_favorite?: boolean
          member_id?: string
          notes?: string | null
          template_name?: string
          times_used?: number
          updated_at?: string
          user_id?: string
          workout_type?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_templates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_templates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_templates_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      booking_check_in_view: {
        Row: {
          booked_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          checked_in_at: string | null
          created_at: string | null
          id: string | null
          member_id: string | null
          session_id: string | null
          status: Database["public"]["Enums"]["booking_status"] | null
          updated_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          booked_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          created_at?: string | null
          id?: string | null
          member_id?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          booked_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          checked_in_at?: string | null
          created_at?: string | null
          id?: string | null
          member_id?: string | null
          session_id?: string | null
          status?: Database["public"]["Enums"]["booking_status"] | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_check_in_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "member_limited_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_member_id_fkey"
            columns: ["member_id"]
            isOneToOne: false
            referencedRelation: "members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "class_bookings_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "class_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_item_rating_summary: {
        Row: {
          avg_rating: number | null
          menu_item_id: string | null
          review_count: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "cafe_reviews_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      cafe_reviews_public: {
        Row: {
          comment: string | null
          created_at: string | null
          id: string | null
          is_verified_purchase: boolean | null
          menu_item_id: string | null
          photo_path: string | null
          rating: number | null
          reviewer_display_name: string | null
          tags: string[] | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          created_at?: string | null
          id?: string | null
          is_verified_purchase?: boolean | null
          menu_item_id?: string | null
          photo_path?: string | null
          rating?: number | null
          reviewer_display_name?: string | null
          tags?: string[] | null
        }
        Update: {
          comment?: string | null
          created_at?: string | null
          id?: string | null
          is_verified_purchase?: boolean | null
          menu_item_id?: string | null
          photo_path?: string | null
          rating?: number | null
          reviewer_display_name?: string | null
          tags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "cafe_reviews_menu_item_id_fkey"
            columns: ["menu_item_id"]
            isOneToOne: false
            referencedRelation: "cafe_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      event_financial_rollup: {
        Row: {
          assigned_staff_id: string | null
          client_email: string | null
          client_name: string | null
          confirmed_at: string | null
          event_date: string | null
          event_id: string | null
          event_kind: string | null
          event_title: string | null
          final_due_date: string | null
          financial_id: string | null
          invoiced_cents: number | null
          needs_review: boolean | null
          next_due_date: string | null
          outstanding_cents: number | null
          overdue_cents: number | null
          paid_cents: number | null
          private_event_id: string | null
          refunded_cents: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "event_financials_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "event_financials_private_event_id_fkey"
            columns: ["private_event_id"]
            isOneToOne: false
            referencedRelation: "private_events"
            referencedColumns: ["id"]
          },
        ]
      }
      event_vote_tallies: {
        Row: {
          event_slug: string | null
          option_key: string | null
          percentage: number | null
          total_votes: number | null
          vote_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      gut_reset_sessions_public: {
        Row: {
          capacity: number | null
          created_at: string | null
          id: string | null
          length_days: number | null
          spots_taken: number | null
          start_date: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number | null
          created_at?: string | null
          id?: string | null
          length_days?: number | null
          spots_taken?: number | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          capacity?: number | null
          created_at?: string | null
          id?: string | null
          length_days?: number | null
          spots_taken?: number | null
          start_date?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      instructor_public_profiles: {
        Row: {
          bio: string | null
          created_at: string | null
          first_name: string | null
          id: string | null
          is_active: boolean | null
          last_name: string | null
          photo_url: string | null
          specialties: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          first_name?: string | null
          id?: string | null
          is_active?: boolean | null
          last_name?: string | null
          photo_url?: string | null
          specialties?: string[] | null
          updated_at?: string | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          first_name?: string | null
          id?: string | null
          is_active?: boolean | null
          last_name?: string | null
          photo_url?: string | null
          specialties?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      member_check_in_view: {
        Row: {
          email: string | null
          first_name: string | null
          gender: string | null
          id: string | null
          last_name: string | null
          member_id: string | null
          membership_type: string | null
          phone: string | null
          photo_url: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string | null
          last_name?: string | null
          member_id?: string | null
          membership_type?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string | null
        }
        Update: {
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string | null
          last_name?: string | null
          member_id?: string | null
          membership_type?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string | null
        }
        Relationships: []
      }
      member_limited_view: {
        Row: {
          activated_at: string | null
          created_at: string | null
          email: string | null
          first_name: string | null
          gender: string | null
          id: string | null
          is_founding_member: boolean | null
          last_name: string | null
          member_id: string | null
          membership_end_date: string | null
          membership_start_date: string | null
          membership_type: string | null
          phone: string | null
          photo_url: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string | null
          is_founding_member?: boolean | null
          last_name?: string | null
          member_id?: string | null
          membership_end_date?: string | null
          membership_start_date?: string | null
          membership_type?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          activated_at?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          gender?: string | null
          id?: string | null
          is_founding_member?: boolean | null
          last_name?: string | null
          member_id?: string | null
          membership_end_date?: string | null
          membership_start_date?: string | null
          membership_type?: string | null
          phone?: string | null
          photo_url?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      pt_cash_transactions: {
        Row: {
          amount_cents: number | null
          direction: string | null
          installment_id: string | null
          invoice_id: string | null
          method: string | null
          occurred_at: string | null
          pass_id: string | null
          payment_type: string | null
          related_payment_id: string | null
          source_id: string | null
          source_table: string | null
          status: string | null
          stripe_payment_intent_id: string | null
          transaction_key: string | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      pt_pass_balances: {
        Row: {
          available_to_book: number | null
          entitlement_remaining: number | null
          pass_id: string | null
          sessions_consumed: number | null
          sessions_purchased: number | null
          sessions_reserved: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      public_instructors_view: {
        Row: {
          bio: string | null
          created_at: string | null
          first_name: string | null
          id: string | null
          is_active: boolean | null
          last_name: string | null
          photo_url: string | null
          specialties: string[] | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string | null
          first_name?: string | null
          id?: string | null
          is_active?: boolean | null
          last_name?: string | null
          photo_url?: string | null
          specialties?: string[] | null
        }
        Update: {
          bio?: string | null
          created_at?: string | null
          first_name?: string | null
          id?: string | null
          is_active?: boolean | null
          last_name?: string | null
          photo_url?: string | null
          specialties?: string[] | null
        }
        Relationships: []
      }
    }
    Functions: {
      _admin_add_event_attendee_impl: {
        Args: {
          _amount_cents?: number
          _email?: string
          _event_id: string
          _first_name: string
          _last_name: string
          _override?: boolean
          _override_reason?: string
          _payment_note?: string
          _phone?: string
          _ticket_type?: string
          _user_id?: string
        }
        Returns: Json
      }
      _assert_member_insight_access: {
        Args: { _member_id: string }
        Returns: undefined
      }
      _calculate_churn_risk_impl: {
        Args: { p_member_id: string }
        Returns: number
      }
      _calculate_engagement_score_impl: {
        Args: { p_days?: number; p_member_id: string }
        Returns: number
      }
      _calculate_health_score_impl: {
        Args: { _member_id: string }
        Returns: number
      }
      _calculate_member_ltv_impl: {
        Args: { p_member_id: string }
        Returns: number
      }
      _caller_owns_member_or_staff: {
        Args: { _member_id: string }
        Returns: boolean
      }
      _check_and_award_achievements_impl: {
        Args: { _member_id: string }
        Returns: undefined
      }
      _clock_department: { Args: { _uid: string }; Returns: string }
      _founder_assistant_works: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _founder_case: {
        Args: {
          p_agent: string
          p_evidence: Json
          p_finder: string
          p_key: string
          p_measure: Json
          p_on_yes: Json
          p_options: Json
          p_proposal: string
          p_rank: number
          p_silent: string
          p_summary: string
          p_title: string
          p_unknowns: string[]
        }
        Returns: undefined
      }
      _founder_days: {
        Args: { p_from: string; p_to: string }
        Returns: {
          booked: number
          cafe: number
          day: string
          money_cents: number
          places: number
          spa: number
          training: number
          visits: number
        }[]
      }
      _founder_item_level: {
        Args: { p_life: string; p_series: string; p_visibility: string }
        Returns: string
      }
      _founder_look_impl: {
        Args: { p_agent: string; p_source: string }
        Returns: Json
      }
      _founder_owner_only: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      _founder_person: {
        Args: { p_member: string; p_other: string; p_user: string }
        Returns: string
      }
      _founder_rows: {
        Args: { p_from: string; p_to: string; p_what: string }
        Returns: {
          cents: number
          day: string
          detail: string
          id: string
          link: string
          n: number
          places: number
          start: number
          state: string
          title: string
          who: string
        }[]
      }
      _founder_taken: {
        Args: {
          p_day: string
          p_end: number
          p_except: string
          p_start: number
        }
        Returns: boolean
      }
      _founder_teacher: { Args: Record<PropertyKey, never>; Returns: string[] }
      _founder_team_log: { Args: { p_what: string }; Returns: undefined }
      _founder_time: {
        Args: { p_from: string; p_to: string }
        Returns: {
          blocks: boolean
          day: string
          end_min: number
          item: string
          level: string
          life: string
          note: string
          show: string[]
          start_min: number
          title: string
          words: string
        }[]
      }
      _founder_try: {
        Args: {
          p_day: string
          p_except: string
          p_minutes: number
          p_start: string
        }
        Returns: string
      }
      _generate_referral_code_impl: {
        Args: { _member_id: string }
        Returns: string
      }
      _get_member_service_utilization_impl: {
        Args: { p_days?: number; p_member_id: string }
        Returns: Json
      }
      _get_payment_metrics_impl: {
        Args: { p_end_date: string; p_start_date: string }
        Returns: Json
      }
      _get_subscription_health_impl: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      _staff_pin_hash: { Args: { _pin: string }; Returns: string }
      _staff_set_class_booking_attendance_impl: {
        Args: { _booking_id: string; _status: string }
        Returns: Json
      }
      account_credit_balance: { Args: { p_user_id: string }; Returns: number }
      adjust_cafe_credit: {
        Args: { _amount_cents: number; _member_id: string; _reason: string }
        Returns: string
      }
      admin_add_event_attendee: {
        Args: {
          _amount_cents?: number
          _email?: string
          _event_id: string
          _first_name: string
          _last_name: string
          _override?: boolean
          _override_reason?: string
          _payment_note?: string
          _phone?: string
          _ticket_type?: string
          _user_id?: string
        }
        Returns: Json
      }
      admin_add_society_person: {
        Args: {
          _book_suggestion: string
          _email: string
          _full_name: string
          _phone: string
          _preferred_rhythm: string
          _staff_note: string
          _themes: string[]
          _user_id: string
        }
        Returns: Json
      }
      admin_adjust_account_credit: {
        Args: { p_amount_cents: number; p_reason: string; p_user_id: string }
        Returns: Json
      }
      admin_adjust_shift_clock: {
        Args: {
          _clock_in: string
          _clock_out: string
          _reason: string
          _shift_id: string
        }
        Returns: undefined
      }
      admin_cancel_class_session: {
        Args: {
          _cancellation_reason?: string
          _is_hidden?: boolean
          _session_id: string
        }
        Returns: Json
      }
      admin_cancel_kids_care_booking: {
        Args: { p_booking_id: string; p_cancellation_reason?: string }
        Returns: Json
      }
      admin_cancel_scheduled_send: {
        Args: { _jobid: number }
        Returns: undefined
      }
      admin_clear_staff_pin: {
        Args: { _staff_user_id: string }
        Returns: undefined
      }
      admin_create_kids_care_booking: {
        Args: {
          p_booking_date: string
          p_child_age: number
          p_child_name: string
          p_end_time: string
          p_member_id: string
          p_pass_id: string
          p_special_instructions?: string
          p_start_time: string
          p_user_id: string
        }
        Returns: Json
      }
      admin_delete_trainer: { Args: { _instructor_id: string }; Returns: Json }
      admin_get_instructor_context: {
        Args: { _instructor_id: string }
        Returns: {
          default_per_class_rate: number
          email: string
          first_name: string
          hourly_rate: number
          id: string
          is_active: boolean
          last_name: string
          pay_type: string
          photo_url: string
        }[]
      }
      admin_gift_card_redemptions: {
        Args: { p_gift_card_id: string }
        Returns: {
          amount_cents: number
          applied_to_id: string
          applied_to_type: string
          balance_after_cents: number
          created_at: string
          id: string
          notes: string
          redeemed_by_name: string
        }[]
      }
      admin_gift_card_search: {
        Args: {
          p_from?: string
          p_limit?: number
          p_offset?: number
          p_search?: string
          p_source?: string
          p_status?: string
          p_to?: string
        }
        Returns: {
          amount_cents: number
          balance_cents: number
          code: string
          created_at: string
          custom_message: string
          delivered_at: string
          derived_status: string
          email_sent_at: string
          expires_at: string
          first_redeemed_at: string
          hide_amount: boolean
          id: string
          notes: string
          payment_method: string
          purchase_source: string
          purchaser_email: string
          purchaser_name: string
          recipient_email: string
          recipient_name: string
          redeemed_cents: number
          redemption_count: number
          scheduled_send_at: string
          service_label: string
          status: string
          total_count: number
        }[]
      }
      admin_grant_instructor_portal: {
        Args: { _instructor_id: string }
        Returns: Json
      }
      admin_link_member_to_user: {
        Args: { _member_id: string; _user_email: string }
        Returns: boolean
      }
      admin_list_scheduled_sends: {
        Args: Record<PropertyKey, never>
        Returns: {
          jobid: number
          jobname: string
          schedule: string
        }[]
      }
      admin_mark_instructor_invited: {
        Args: { _instructor_id: string }
        Returns: undefined
      }
      admin_mark_pay_period_paid: {
        Args: { _note?: string; _period_id: string }
        Returns: {
          auto_roll: boolean
          created_at: string
          end_date: string
          id: string
          instructor_id: string
          paid_at: string | null
          paid_by: string | null
          payment_note: string | null
          rate_per_class: number
          start_date: string
          status: string
          total_amount: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "instructor_pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_payroll_sources: {
        Args: { _end: string; _start: string }
        Returns: {
          detail: Json
          person_key: string
          person_name: string
          source: string
        }[]
      }
      admin_person_activity: {
        Args: Record<PropertyKey, never>
        Returns: {
          audience: string
          body_roller_sessions: number
          cafe_count: number
          cafe_spend: number
          class_90d: number
          class_count: number
          class_type_ids: string[]
          email: string
          first_name: string
          last_cafe_at: string
          last_checkin_at: string
          last_class_date: string
          last_name: string
          last_pt_at: string
          last_recovery_at: string
          last_spa_date: string
          massage_count: number
          member_id: string
          member_status: string
          membership_type: string
          person_key: string
          phone: string
          pt_count: number
          recovery_count: number
          sms_opt_in: boolean
          spa_count: number
          user_id: string
        }[]
      }
      admin_remove_event_attendee: {
        Args: { _reason?: string; _ticket_id: string }
        Returns: Json
      }
      admin_remove_society_person: { Args: { _id: string }; Returns: Json }
      admin_retention_visits: {
        Args: { p_days?: number }
        Returns: {
          kind: string
          member_id: string
          visit_day: string
        }[]
      }
      admin_seasonal_class_purchases: {
        Args: Record<PropertyKey, never>
        Returns: {
          buyer_email: string
          buyer_name: string
          classes_booked: number
          classes_remaining: number
          classes_total: number
          day_pass_id: string
          day_pass_used_at: string
          expires_at: string
          offer_key: string
          pass_id: string
          price_paid: number
          purchased_at: string
          user_id: string
        }[]
      }
      admin_seasonal_hot_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          bought_at: string
          contacted_at: string
          email: string
          first_name: string
          is_member: boolean
          last_name: string
          phone: string
          priority: number
          reason: string
          reason_key: string
          trainer: string
          user_id: string
        }[]
      }
      admin_seasonal_purchase_extras: {
        Args: Record<PropertyKey, never>
        Returns: {
          cafe_expires_at: string
          cafe_granted_cents: number
          cafe_member_balance_cents: number
          guest_class: string
          guest_class_date: string
          guest_name: string
          guest_status: string
          pass_id: string
        }[]
      }
      admin_set_class_session_hidden: {
        Args: { _is_hidden: boolean; _session_id: string }
        Returns: Json
      }
      admin_set_pt_session_payment: {
        Args: {
          p_amount_cents?: number
          p_appointment_id: string
          p_note?: string
          p_payment_method?: string
          p_payment_status: string
          p_stripe_payment_intent_id?: string
        }
        Returns: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pt_appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_staff_pin: {
        Args: { _pin: string; _staff_user_id: string }
        Returns: undefined
      }
      admin_sms_optout_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_spa_client_packages: {
        Args: { p_service_key?: string }
        Returns: {
          client_email: string
          client_name: string
          expires_on: string
          id: string
          next_appointment: string
          package_name: string
          price_paid_cents: number
          purchased_at: string
          service_key: string
          sessions_total: number
          sessions_used: number
          status: string
          user_id: string
        }[]
      }
      admin_unmark_pay_period_paid: {
        Args: { _period_id: string }
        Returns: {
          auto_roll: boolean
          created_at: string
          end_date: string
          id: string
          instructor_id: string
          paid_at: string | null
          paid_by: string | null
          payment_note: string | null
          rate_per_class: number
          start_date: string
          status: string
          total_amount: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "instructor_pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_update_gift_card: {
        Args: {
          p_clear_expiry?: boolean
          p_expires_at?: string
          p_gift_card_id: string
          p_notes?: string
          p_void?: boolean
        }
        Returns: Json
      }
      append_spa_setup_nudge: {
        Args: { _appointment_id: string; _entry: Json }
        Returns: undefined
      }
      apply_billing_link_repairs: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      apply_billing_status_change: {
        Args: {
          p_changed_by?: string
          p_member_id: string
          p_reason: string
          p_stripe_event_id?: string
          p_target: string
        }
        Returns: string
      }
      apply_pending_reapplication: {
        Args: { p_client_key: string }
        Returns: string
      }
      approve_event_guest_request: {
        Args: { _amount_cents?: number; _request_id: string }
        Returns: Json
      }
      arm_body_roller_send: {
        Args: { _id: string; _send_at: string }
        Returns: undefined
      }
      arm_checkout_outreach_send: {
        Args: { _at: string; _id: string }
        Returns: undefined
      }
      arm_class_waitlist_card_recovery: {
        Args: { p_at: string; p_id: string }
        Returns: undefined
      }
      arm_event_checkout_reminder: {
        Args: { _at: string; _id: string }
        Returns: undefined
      }
      arm_google_review_timer: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      arm_marketing_campaign: {
        Args: { _id: string; _send_at: string }
        Returns: undefined
      }
      arm_membership_invite_reminder: {
        Args: { _at: string; _id: string }
        Returns: undefined
      }
      arm_planner_reminder_timer: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      arm_sms_campaign: {
        Args: { _id: string; _send_at: string }
        Returns: undefined
      }
      arm_spa_checkout_sweep: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      assert_kiosk_staff: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      award_class_milestones: {
        Args: { p_booking_id: string }
        Returns: undefined
      }
      award_referral_points: {
        Args: { _referred_member_id: string; _referring_member_id: string }
        Returns: undefined
      }
      billing_link_repair_preview: {
        Args: Record<PropertyKey, never>
        Returns: {
          detail: string
          member_id: string
          member_name: string
          repair: string
          stripe_invoice_id: string
        }[]
      }
      billing_link_repair_preview_for_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          detail: string
          member_id: string
          member_name: string
          repair: string
          stripe_invoice_id: string
        }[]
      }
      book_pt_appointment: {
        Args: {
          p_duration_minutes?: number
          p_force?: boolean
          p_format: Database["public"]["Enums"]["pt_format"]
          p_instructor_id?: string
          p_location_id?: string
          p_notes?: string
          p_override_reason?: string
          p_pass_id?: string
          p_rate_cents?: number
          p_starts_at: string
          p_unpaid?: boolean
          p_user_id: string
        }
        Returns: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pt_appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      book_spa_package_session: {
        Args: {
          p_check_only?: boolean
          p_client_package_id?: string
          p_date: string
          p_notes?: string
          p_service_key: string
          p_time: string
          p_user_id: string
          p_visit_type: string
          p_zone_id: string
        }
        Returns: Json
      }
      book_wellness_appointment: {
        Args: {
          p_appointment_date: string
          p_appointment_time: string
          p_cleanup_minutes: number
          p_credit_type: string
          p_duration_minutes: number
          p_member_notes?: string
          p_service_category: string
          p_service_id: string
          p_service_name: string
          p_service_price: number
        }
        Returns: Json
      }
      cafe_pending_expiry_cents: {
        Args: { _member_id: string }
        Returns: number
      }
      calculate_churn_risk: { Args: { p_member_id: string }; Returns: number }
      calculate_engagement_score: {
        Args: { p_days?: number; p_member_id: string }
        Returns: number
      }
      calculate_health_score: { Args: { _member_id: string }; Returns: number }
      calculate_member_ltv: { Args: { p_member_id: string }; Returns: number }
      campaign_can_open: { Args: { p_plan: string }; Returns: boolean }
      campaign_email_results: { Args: { p_campaign_id: string }; Returns: Json }
      campaign_to_studio: {
        Args: { p_piece: string; p_version: number }
        Returns: string
      }
      can_manage_staff_schedule: {
        Args: { _user_id: string }
        Returns: boolean
      }
      can_read_spa_screening: {
        Args: { _service_key: string }
        Returns: boolean
      }
      can_self_join_society_next_round: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      cancel_class_booking: { Args: { _booking_id: string }; Returns: Json }
      cancel_event_reservation: { Args: { _slug: string }; Returns: Json }
      cancel_pt_appointment: {
        Args: {
          p_appointment_id: string
          p_outcome?: string
          p_override_reason?: string
          p_reason?: string
        }
        Returns: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pt_appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_scheduled_gift_card: {
        Args: { p_gift_card_id: string }
        Returns: Json
      }
      cancel_seasonal_guest_booking: {
        Args: { _credit_id: string }
        Returns: Json
      }
      capture_spa_booking_source: {
        Args: { p_id: string; p_source: Json }
        Returns: boolean
      }
      changed_columns: { Args: { p_new: Json; p_old: Json }; Returns: string[] }
      check_and_award_achievements: {
        Args: { _member_id: string }
        Returns: undefined
      }
      check_for_duplicate_check_in: {
        Args: { p_check_in_window_minutes?: number; p_member_id: string }
        Returns: boolean
      }
      check_freeze_block_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked: boolean
          outstanding_cents: number
          reason: string
        }[]
      }
      check_goal_milestones: { Args: { _goal_id: string }; Returns: undefined }
      check_spa_appointment_conflict: {
        Args: {
          p_appointment_date: string
          p_appointment_time: string
          p_cleanup_minutes?: number
          p_duration_minutes: number
          p_exclude_appointment_id?: string
          p_room_id?: string
          p_staff_id?: string
        }
        Returns: {
          conflict_type: string
          conflicting_appointment_id: string
          has_conflict: boolean
        }[]
      }
      checkout_outreach_list: {
        Args: {
          _category: string
          _limit: number
          _offset: number
          _state: string
        }
        Returns: Json
      }
      checkout_outreach_overview: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      checkout_outreach_template_for: {
        Args: { _category: string; _item_id: string }
        Returns: {
          category: string
          created_at: string
          enabled: boolean
          id: string
          image_url: string | null
          label: string | null
          override_id: string | null
          override_kind: string | null
          step1_body: string
          step1_button: string
          step1_subject: string
          step2_body: string
          step2_button: string
          step2_subject: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "checkout_outreach_templates"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      claim_class_waitlist_card: {
        Args: { p_id: string; p_recover?: boolean }
        Returns: Json
      }
      claim_google_review_message: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      claim_mothers_day_pack: {
        Args: { _code: string; _email: string }
        Returns: {
          claimed_count: number
          pass_ids: string[]
        }[]
      }
      claim_my_spa_guest_appointments: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      claim_spa_appointment_link: {
        Args: { _appointment_id: string }
        Returns: boolean
      }
      claim_sponsored_ending_notices: {
        Args: { p_dry_run?: boolean }
        Returns: {
          email: string
          end_date: string
          first_name: string
          invite_token: string
          member_id: string
        }[]
      }
      claim_verified_spa_guest_bookings: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_checkout_outreach: {
        Args: {
          _category: string
          _email: string
          _item_key: string
          _payment_intent: string
          _user_id: string
        }
        Returns: undefined
      }
      complete_guest_visit: { Args: { _id: string }; Returns: undefined }
      confirm_member_link: { Args: { _code: string }; Returns: string }
      copy_kids_care_hour_slots: {
        Args: { p_source: string; p_targets: string[] }
        Returns: undefined
      }
      copy_schedule_week: {
        Args: { p_from_week: string; p_to_week: string }
        Returns: Json
      }
      create_atomic_class_booking: {
        Args: {
          _member_credit_id?: string
          _pass_id?: string
          _payment_method: string
          _session_id: string
          _user_id: string
        }
        Returns: Json
      }
      create_fundraiser_class_booking: {
        Args: { _amount_cents: number; _session_id: string; _user_id: string }
        Returns: Json
      }
      current_user_email: { Args: Record<PropertyKey, never>; Returns: string }
      current_user_email_lower: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      decline_event_guest_request: {
        Args: { _request_id: string }
        Returns: Json
      }
      delete_class_type: {
        Args: { _class_type_id: string; _force?: boolean }
        Returns: Json
      }
      delete_pt_pack: { Args: { p_pack_id: string }; Returns: Json }
      disarm_marketing_campaign: { Args: { _id: string }; Returns: undefined }
      effective_waiver_status: {
        Args: { _user_ids: string[] }
        Returns: {
          signed_at: string
          source: string
          status: string
          user_id: string
        }[]
      }
      end_sponsored_memberships: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      ensure_private_event_financials: {
        Args: { p_private_event_id: string }
        Returns: string
      }
      ensure_spa_review_token: {
        Args: { _appointment_id: string }
        Returns: string
      }
      evaluate_member_check_in_eligibility: {
        Args: { p_member_id: string }
        Returns: Json
      }
      expire_cafe_credits: { Args: { _member_id: string }; Returns: undefined }
      expire_class_waitlist_card: { Args: { p_id: string }; Returns: undefined }
      find_or_create_temp_class_session: {
        Args: {
          _class_name: string
          _end_time: string
          _max_capacity?: number
          _session_date: string
          _start_time: string
        }
        Returns: string
      }
      finish_class_waitlist_card: {
        Args: {
          p_id: string
          p_lease_token: string
          p_payment_intent_id: string
        }
        Returns: Json
      }
      finish_freeze_billing_resume: {
        Args: { p_freeze_id: string; p_next_billing_date: string }
        Returns: boolean
      }
      finish_spa_cancellation_settlement: {
        Args: {
          p_credit_cents: number
          p_settlement_id: string
          p_stripe_refund_id: string
        }
        Returns: Json
      }
      finish_support_acknowledgement: {
        Args: { p_error?: string; p_id: string; p_provider_id: string }
        Returns: boolean
      }
      founder_agent_start: {
        Args: { p_agent: string; p_ask: string }
        Returns: string
      }
      founder_answer: {
        Args: {
          p_case: string
          p_decision: string
          p_reason?: string
          p_until?: string
          p_version: number
          p_words: string
        }
        Returns: string
      }
      founder_calendar: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      founder_calendar_change: {
        Args: {
          p_day: string
          p_item: string
          p_minutes: number
          p_note: string
          p_start: string
          p_title: string
        }
        Returns: Json
      }
      founder_can: {
        Args: { p_level: string; p_module: string }
        Returns: boolean
      }
      founder_can_open: { Args: { p_item: string }; Returns: boolean }
      founder_claim_owner: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      founder_club_days: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      founder_figures: { Args: { p_days?: number }; Returns: Json }
      founder_file_item: { Args: { p_path: string }; Returns: string }
      founder_hand_off: {
        Args: {
          p_date: string
          p_item: string
          p_note: string
          p_title: string
          p_urgent: boolean
        }
        Returns: string
      }
      founder_health: { Args: Record<PropertyKey, never>; Returns: Json }
      founder_invite_accept: {
        Args: { p_hash: string; p_user: string }
        Returns: undefined
      }
      founder_invite_create: {
        Args: { p_email: string; p_hash: string; p_name: string }
        Returns: string
      }
      founder_invite_open: { Args: { p_hash: string }; Returns: Json }
      founder_invite_revoke: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      founder_look: {
        Args: { p_agent: string; p_source: string }
        Returns: Json
      }
      founder_module: {
        Args: { p_assigned: string; p_kind: string }
        Returns: string
      }
      founder_my_schedule: {
        Args: { p_from: string; p_to: string }
        Returns: {
          booked: number
          day: string
          end_min: number
          finished: boolean
          id: string
          link: string
          place: string
          source: string
          spots: number
          start_min: number
          title: string
          who: string
        }[]
      }
      founder_next_day: {
        Args: {
          p_after: string
          p_day: number
          p_from: string
          p_repeat: string
        }
        Returns: string
      }
      founder_note_problem: {
        Args: { p_what: string; p_where: string }
        Returns: undefined
      }
      founder_owner_busy: {
        Args: { p_from: string; p_to: string }
        Returns: {
          item_date: string
          minutes: number
          start_time: string
        }[]
      }
      founder_patterns: {
        Args: Record<PropertyKey, never>
        Returns: {
          finder: string
          last_at: string
          times: number
          unchanged: number
        }[]
      }
      founder_proposal_answer: {
        Args: {
          p_anyway?: boolean
          p_id: string
          p_life?: string
          p_visibility?: string
          p_words?: string
          p_yes: boolean
        }
        Returns: Json
      }
      founder_proposal_withdraw: { Args: { p_id: string }; Returns: undefined }
      founder_propose: {
        Args: {
          p_day: string
          p_item?: string
          p_minutes: number
          p_note: string
          p_start: string
          p_title: string
        }
        Returns: Json
      }
      founder_records: {
        Args: { p_from?: string; p_to?: string; p_what: string }
        Returns: Json
      }
      founder_run_checks: { Args: Record<PropertyKey, never>; Returns: Json }
      founder_seen: { Args: Record<PropertyKey, never>; Returns: undefined }
      founder_set_assistant: { Args: { p_user: string }; Returns: undefined }
      founder_set_assistant_status: {
        Args: { p_status: string }
        Returns: undefined
      }
      founder_set_permission: {
        Args: { p_level: string; p_module: string }
        Returns: undefined
      }
      founder_side: { Args: Record<PropertyKey, never>; Returns: string }
      founder_staff_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_assistant: boolean
          name: string
          user_id: string
        }[]
      }
      founder_status: { Args: Record<PropertyKey, never>; Returns: Json }
      founder_teacher_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          linked: boolean
          name: string
        }[]
      }
      founder_team: { Args: Record<PropertyKey, never>; Returns: Json }
      founder_viewing: { Args: Record<PropertyKey, never>; Returns: boolean }
      frontdesk_auto_close_stale_shifts: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      frontdesk_clock_in: {
        Args: { _device_label?: string; _pin: string }
        Returns: {
          clock_in_at: string
          shift_id: string
          staff_name: string
          staff_user_id: string
        }[]
      }
      frontdesk_clock_out: {
        Args: { _device_label?: string; _pin: string }
        Returns: {
          clock_in_at: string
          clock_out_at: string
          minutes_worked: number
          shift_id: string
          staff_name: string
          staff_user_id: string
        }[]
      }
      frontdesk_event_ticket_check_in: {
        Args: { p_checked_in?: boolean; p_ticket_id: string }
        Returns: Json
      }
      frontdesk_open_shifts: {
        Args: Record<PropertyKey, never>
        Returns: {
          clock_in_at: string
          device_label: string
          shift_id: string
          staff_name: string
          staff_user_id: string
        }[]
      }
      frontdesk_society_check_in: {
        Args: {
          p_checked_in?: boolean
          p_event_id: string
          p_person_key: string
        }
        Returns: Json
      }
      frontdesk_staff_roster: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          has_pin: boolean
          pin_updated_at: string
          user_id: string
        }[]
      }
      generate_class_sessions: {
        Args: { _start_date?: string; _weeks_ahead?: number }
        Returns: {
          sessions_created: number
          sessions_skipped: number
        }[]
      }
      generate_gift_card_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_mothers_day_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_referral_code: { Args: { _member_id: string }; Returns: string }
      generate_shifts_from_templates: {
        Args: { week_start: string }
        Returns: {
          inserted_count: number
          skipped_count: number
        }[]
      }
      get_admin_kids_care_bookings: {
        Args: {
          p_age_group?: string
          p_booking_date?: string
          p_date_from?: string
          p_date_to?: string
          p_member_id?: string
          p_status?: string
        }
        Returns: {
          age_group: string
          booking_date: string
          checked_in_at: string
          checked_in_by: string
          checked_out_at: string
          checked_out_by: string
          child_age: number
          child_allergies: string
          child_authorized_pickup_persons: string
          child_emergency_contact_name: string
          child_emergency_contact_phone: string
          child_medical_conditions: string
          child_medications: string
          child_name: string
          child_photo_release: boolean
          child_preferred_activities: string
          child_profile_found: boolean
          child_relationship_to_child: string
          child_special_instructions: string
          created_at: string
          end_time: string
          id: string
          member_id: string
          parent_confirmed_at: string
          parent_confirmed_pickup: boolean
          parent_email: string
          parent_first_name: string
          parent_last_name: string
          pass_classes_remaining: number
          pass_classes_total: number
          pass_expires_at: string
          pass_id: string
          pass_purchased_at: string
          pass_status: string
          pass_type: string
          room: string
          special_instructions: string
          start_time: string
          status: string
          updated_at: string
          user_id: string
        }[]
      }
      get_all_class_type_ratings: {
        Args: Record<PropertyKey, never>
        Returns: {
          average_rating: number
          class_type_id: string
          review_count: number
        }[]
      }
      get_all_spa_service_ratings: {
        Args: Record<PropertyKey, never>
        Returns: {
          average_rating: number
          review_count: number
          service_id: string
        }[]
      }
      get_class_reviews_with_names: {
        Args: { _class_type_id: string }
        Returns: {
          created_at: string
          id: string
          is_visible: boolean
          rating: number
          review_text: string
          reviewer_name: string
        }[]
      }
      get_class_type_ratings: {
        Args: { _class_type_id: string }
        Returns: {
          average_rating: number
          review_count: number
        }[]
      }
      get_dunning_efficiency: {
        Args: { p_end_date: string; p_start_date: string }
        Returns: Json
      }
      get_event_availability: {
        Args: { _slug: string }
        Returns: {
          capacity: number
          remaining: number
          sold: number
          status: string
        }[]
      }
      get_event_member_state: {
        Args: { _slug: string }
        Returns: {
          booking_open: boolean
          early_access_only: boolean
          has_priority: boolean
          has_reservation: boolean
          is_eligible: boolean
          is_full: boolean
          is_member: boolean
          is_waitlisted: boolean
        }[]
      }
      get_event_vote_tallies: {
        Args: { _event_slug: string }
        Returns: {
          option_key: string
          percentage: number
          total_votes: number
          vote_count: number
        }[]
      }
      get_instructor_portal_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          has_auth_account: boolean
          has_portal_role: boolean
          instructor_id: string
          linked_user_id: string
        }[]
      }
      get_instructors_with_contact: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string | null
          can_edit_others_appointments: boolean
          can_self_book: boolean
          created_at: string
          default_location_id: string | null
          default_per_class_rate: number
          email: string
          employment_status: string
          first_name: string
          hourly_rate: number
          id: string
          invited_at: string | null
          is_active: boolean
          is_master: boolean
          is_public_pt: boolean
          last_login_at: string | null
          last_name: string
          pay_type: Database["public"]["Enums"]["instructor_pay_type"]
          phone: string | null
          photo_url: string | null
          portal_enabled: boolean
          schedule_color: string | null
          specialties: string[] | null
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "instructors"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_kids_care_hour_slots_staff: {
        Args: { p_end: string; p_start: string }
        Returns: {
          close_time: string
          created_at: string | null
          created_by: string | null
          id: string
          label: string | null
          notes: string | null
          open_time: string
          slot_date: string
          staff_name: string | null
          updated_at: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "kids_care_hour_slots"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_member_arrears_summary: {
        Args: { p_member_id: string }
        Returns: Json
      }
      get_member_attendance_pattern: {
        Args: { p_days?: number; p_member_id: string }
        Returns: Json
      }
      get_member_cafe_credit_balance: {
        Args: { _member_id: string }
        Returns: Json
      }
      get_member_payment_history: {
        Args: { p_limit?: number; p_member_id: string }
        Returns: Json
      }
      get_member_service_utilization: {
        Args: { p_days?: number; p_member_id: string }
        Returns: Json
      }
      get_monthly_member_growth: {
        Args: { _end_date?: string; _start_date?: string }
        Returns: {
          cancelled: number
          frozen: number
          legacy_backfilled: number
          month: string
          new_members: number
          still_active: number
          with_recorded_payment: number
        }[]
      }
      get_my_class_roster: {
        Args: { _session_id: string }
        Returns: {
          booking_id: string
          name: string
          status: string
        }[]
      }
      get_my_gift_cards: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_cents: number
          balance_cents: number
          code: string
          created_at: string
          custom_message: string
          delivered_at: string
          delivery_status: string
          email_sent_at: string
          expires_at: string
          first_redeemed_at: string
          hide_amount: boolean
          id: string
          payment_method: string
          recipient_email: string
          recipient_name: string
          redeemed_cents: number
          redemption_count: number
          scheduled_send_at: string
          service_label: string
          status: string
          tip_cents: number
        }[]
      }
      get_my_instructor_profile: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string | null
          can_edit_others_appointments: boolean
          can_self_book: boolean
          created_at: string
          default_location_id: string | null
          default_per_class_rate: number
          email: string
          employment_status: string
          first_name: string
          hourly_rate: number
          id: string
          invited_at: string | null
          is_active: boolean
          is_master: boolean
          is_public_pt: boolean
          last_login_at: string | null
          last_name: string
          pay_type: Database["public"]["Enums"]["instructor_pay_type"]
          phone: string | null
          photo_url: string | null
          portal_enabled: boolean
          schedule_color: string | null
          specialties: string[] | null
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "instructors"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_my_mothers_day_vouchers: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_paid_cents: number
          buyer_email: string
          buyer_name: string
          buyer_user_id: string
          code: string
          expires_at: string
          id: string
          is_gift_to_me: boolean
          is_purchaser: boolean
          massage_choice: string
          massage_duration: number
          purchased_at: string
          recipient_email: string
          recipient_name: string
          status: Database["public"]["Enums"]["mothers_day_voucher_status"]
        }[]
      }
      get_my_team_access: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          has_membership: boolean
          instructor_id: string
          is_trainer: boolean
          therapist_id: string
        }[]
      }
      get_my_team_schedule: {
        Args: { _from: string; _to: string }
        Returns: {
          booked: number
          capacity: number
          client_name: string
          client_user_id: string
          day: string
          item_id: string
          kind: string
          minutes: number
          note: string
          place: string
          start_time: string
          status: string
          title: string
        }[]
      }
      get_next_waitlist_position: {
        Args: { p_session_id: string }
        Returns: number
      }
      get_payment_metrics: {
        Args: { p_end_date: string; p_start_date: string }
        Returns: Json
      }
      get_pending_class_milestone: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_pending_spa_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          completed_at: string
          service_id: string
          service_name: string
          therapist_id: string
          therapist_name: string
        }[]
      }
      get_pt_eligible_trainers: {
        Args: {
          p_format?: Database["public"]["Enums"]["pt_format"]
          p_session_code?: string
        }
        Returns: {
          first_name: string
          id: string
          last_name: string
          session_codes: string[]
        }[]
      }
      get_public_class_reviews: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_category: string
          class_type_id: string
          class_type_name: string
          created_at: string
          id: string
          instructor_id: string
          instructor_name: string
          rating: number
          review_text: string
          reviewer_name: string
        }[]
      }
      get_public_instructors: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string
          first_name: string
          id: string
          is_active: boolean
          last_name: string
          photo_url: string
          specialties: string[]
        }[]
      }
      get_public_kids_care_hour_slots: {
        Args: { p_end: string; p_start: string }
        Returns: {
          close_time: string
          id: string
          label: string
          open_time: string
          slot_date: string
        }[]
      }
      get_public_spa_therapists: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string
          first_name: string
          full_name: string
          id: string
          is_active: boolean
          last_name: string
          photo_url: string
          specialties: string[]
        }[]
      }
      get_public_trainer_availability: {
        Args: { _from: string; _instructor_id: string; _to: string }
        Returns: {
          day: string
          end_time: string
          label: string
          start_time: string
          weekday: number
        }[]
      }
      get_public_trainer_blocks: {
        Args: { _from: string; _instructor_id: string; _to: string }
        Returns: {
          end_date: string
          end_time: string
          id: string
          reason: string
          start_date: string
          start_time: string
        }[]
      }
      get_revenue_summary: {
        Args: { p_end: string; p_start: string }
        Returns: {
          area: string
          business_date: string
          entries: number
          estimated_entries: number
          fee_cents: number
          gross_cents: number
          is_member: boolean
          kind: string
          net_cents: number
          tax_cents: number
          taxable: boolean
          tender: string
          tip_cents: number
        }[]
      }
      get_scheduled_functions_config: {
        Args: Record<PropertyKey, never>
        Returns: {
          anon_key: string
          supabase_url: string
        }[]
      }
      get_spa_busy_slots: {
        Args: { p_date: string }
        Returns: {
          appointment_time: string
          cleanup_minutes: number
          duration_minutes: number
          room_id: string
          staff_id: string
        }[]
      }
      get_spa_closure_slots: {
        Args: { p_from: string; p_to: string }
        Returns: {
          appointment_time: string
          cleanup_minutes: number
          closure_date: string
          duration_minutes: number
          room_id: string
          staff_id: string
        }[]
      }
      get_spa_review_token_info: {
        Args: { _token: string }
        Returns: {
          already_used: boolean
          appointment_date: string
          appointment_time: string
          expired: boolean
          reviewer_name: string
          service_name: string
          therapist_name: string
          valid: boolean
        }[]
      }
      get_spa_reviews_with_names: {
        Args: { _service_id?: string }
        Returns: {
          created_at: string
          id: string
          is_visible: boolean
          rating: number
          review_text: string
          reviewer_name: string
          service_id: string
          service_name: string
          therapist_id: string
          therapist_name: string
        }[]
      }
      get_spa_therapist_logins: {
        Args: Record<PropertyKey, never>
        Returns: {
          account_name: string
          has_account: boolean
          login_on: boolean
          therapist_id: string
        }[]
      }
      get_spa_therapists_with_contact: {
        Args: Record<PropertyKey, never>
        Returns: {
          bio: string | null
          created_at: string
          email: string | null
          full_name: string
          hourly_rate: number
          id: string
          is_active: boolean
          phone: string | null
          photo_url: string | null
          specialties: string[] | null
          updated_at: string
          user_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "spa_therapists"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_subscription_health: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_therapist_payroll: {
        Args: { _end_date: string; _start_date: string; _therapist_id: string }
        Returns: Json
      }
      get_waitlist_counts: {
        Args: { p_session_ids: string[] }
        Returns: {
          count: number
          session_id: string
        }[]
      }
      google_review_slot: { Args: { _at: string }; Returns: string }
      grant_cafe_cash_credit: {
        Args: { _amount_cents: number; _member_id: string; _reason: string }
        Returns: string
      }
      grant_cafe_prepaid_items: {
        Args: {
          _member_id: string
          _menu_item_id: string
          _quantity: number
          _reason: string
        }
        Returns: string
      }
      grant_monthly_membership_credit: {
        Args: {
          p_amount: number
          p_credit_type: Database["public"]["Enums"]["credit_type"]
          p_cycle_end: string
          p_cycle_start: string
          p_expires_at: string
          p_member_id: string
          p_metadata?: Json
          p_source?: string
          p_stripe_invoice_id: string
          p_stripe_subscription_id: string
          p_user_id: string
        }
        Returns: Json
      }
      has_any_role: {
        Args: {
          _roles: Database["public"]["Enums"]["app_role"][]
          _user_id: string
        }
        Returns: boolean
      }
      has_any_staff_role: { Args: { _user_id: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_staff_event_access: { Args: { _uid: string }; Returns: boolean }
      has_unlinked_membership: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      import_marketing_contacts: {
        Args: { _source_label: string; rows: Json }
        Returns: Json
      }
      increment_promotion_redemption: {
        Args: { _promotion_id: string }
        Returns: undefined
      }
      internal_task_token: { Args: Record<PropertyKey, never>; Returns: string }
      invoice_has_recorded_payment: {
        Args: { p_member_id: string; p_stripe_invoice_id: string }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
      is_email_blocked: { Args: { p_email: string }; Returns: boolean }
      is_member_past_due: { Args: { p_member_id: string }; Returns: boolean }
      is_privileged_row_writer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_society_roster_member: { Args: { _uid: string }; Returns: boolean }
      is_spa_provider: { Args: { _user_id: string }; Returns: boolean }
      issue_guest_feedback_token: {
        Args: { p_guest_pass_id: string }
        Returns: string
      }
      join_event_waitlist: {
        Args: { _phone?: string; _slug: string }
        Returns: Json
      }
      join_waitlist_with_hold: {
        Args: {
          p_credit_id?: string
          p_method: string
          p_pass_id?: string
          p_session_id: string
        }
        Returns: Json
      }
      kiosk_acknowledge_conversation: {
        Args: {
          p_acknowledged?: boolean
          p_conversation_id: string
          p_staff_name?: string
        }
        Returns: undefined
      }
      kiosk_acknowledge_conversation_impl: {
        Args: {
          p_acknowledged?: boolean
          p_conversation_id: string
          p_staff_name?: string
        }
        Returns: undefined
      }
      kiosk_adjust_member_credits: {
        Args: { p_credit_id: string; p_delta: number; p_reason?: string }
        Returns: Json
      }
      kiosk_adjust_member_credits_impl: {
        Args: { p_credit_id: string; p_delta: number; p_reason?: string }
        Returns: Json
      }
      kiosk_cafe_active_orders: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      kiosk_cafe_active_orders_impl: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      kiosk_cafe_notification_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          latest_order_at: string
          pending_count: number
          preparing_count: number
          total_active_count: number
        }[]
      }
      kiosk_cafe_notification_counts_impl: {
        Args: Record<PropertyKey, never>
        Returns: {
          latest_order_at: string
          pending_count: number
          preparing_count: number
          total_active_count: number
        }[]
      }
      kiosk_check_in_class: { Args: { p_booking_id: string }; Returns: Json }
      kiosk_check_in_class_impl: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      kiosk_check_in_guest: { Args: { p_guest_pass_id: string }; Returns: Json }
      kiosk_check_in_guest_impl: {
        Args: { p_guest_pass_id: string }
        Returns: Json
      }
      kiosk_check_in_kids_care: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      kiosk_check_in_kids_care_impl: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      kiosk_check_in_member: {
        Args: { p_member_id_text: string }
        Returns: Json
      }
      kiosk_check_in_member_impl: {
        Args: { p_member_id_text: string }
        Returns: Json
      }
      kiosk_check_in_pt: { Args: { p_pt_id: string }; Returns: Json }
      kiosk_check_in_spa: { Args: { p_spa_id: string }; Returns: Json }
      kiosk_check_in_spa_impl: { Args: { p_spa_id: string }; Returns: Json }
      kiosk_check_out_kids_care: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      kiosk_check_out_kids_care_impl: {
        Args: { p_booking_id: string }
        Returns: Json
      }
      kiosk_class_roster: { Args: { p_session_id: string }; Returns: Json }
      kiosk_class_roster_impl: { Args: { p_session_id: string }; Returns: Json }
      kiosk_expected_guests: { Args: Record<PropertyKey, never>; Returns: Json }
      kiosk_kids_care_roster: {
        Args: { p_booking_date: string }
        Returns: Json
      }
      kiosk_kids_care_roster_impl: {
        Args: { p_booking_date: string }
        Returns: Json
      }
      kiosk_mark_conversation_read: {
        Args: { p_conversation_id: string }
        Returns: number
      }
      kiosk_resolve_conversation: {
        Args: { p_conversation_id: string; p_resolved?: boolean }
        Returns: boolean
      }
      kiosk_search_pt_impl: { Args: { p_query: string }; Returns: Json }
      kiosk_search_visitors: { Args: { p_query: string }; Returns: Json }
      kiosk_search_visitors_impl: { Args: { p_query: string }; Returns: Json }
      kiosk_send_staff_reply: {
        Args: { p_conversation_id: string; p_message: string }
        Returns: string
      }
      kiosk_set_conversation_status: {
        Args: { p_conversation_id: string; p_status: string }
        Returns: boolean
      }
      kiosk_support_notification_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          latest_member_message_at: string
          open_count: number
          unacknowledged_count: number
          unread_count: number
        }[]
      }
      kiosk_support_notification_counts_impl: {
        Args: Record<PropertyKey, never>
        Returns: {
          latest_member_message_at: string
          open_count: number
          unacknowledged_count: number
          unread_count: number
        }[]
      }
      kiosk_todays_attendance: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      kiosk_todays_attendance_impl: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      kiosk_todays_pt: { Args: Record<PropertyKey, never>; Returns: Json }
      kiosk_update_cafe_order_status: {
        Args: { p_new_status: string; p_order_id: string }
        Returns: undefined
      }
      kiosk_update_cafe_order_status_impl: {
        Args: { p_new_status: string; p_order_id: string }
        Returns: undefined
      }
      link_failures_to_payment: {
        Args: { p_attempt_id: string }
        Returns: number
      }
      link_member_by_email: {
        Args: Record<PropertyKey, never>
        Returns: {
          activated_at: string
          activation_deadline: string
          annual_fee_paid_at: string
          approved_at: string
          email: string
          first_name: string
          gender: string
          id: string
          is_founding_member: boolean
          last_name: string
          locked_start_date: string
          member_id: string
          membership_type: string
          status: string
          user_id: string
        }[]
      }
      load_gift_card_to_credit: {
        Args: { p_code: string; p_user_id?: string }
        Returns: Json
      }
      log_payment_attempt: {
        Args: {
          p_amount?: number
          p_attempt_number?: number
          p_currency?: string
          p_decline_code?: string
          p_decline_reason?: string
          p_failed_at?: string
          p_failure_code?: string
          p_failure_message?: string
          p_invoice_number?: string
          p_member_id: string
          p_metadata?: Json
          p_next_retry_at?: string
          p_payment_method_id?: string
          p_payment_method_type?: string
          p_retry_attempted?: boolean
          p_status?: string
          p_stripe_charge_id?: string
          p_stripe_invoice_id?: string
          p_stripe_payment_intent_id?: string
          p_stripe_subscription_id?: string
          p_succeeded_at?: string
        }
        Returns: string
      }
      lookup_mothers_day_voucher: { Args: { p_code: string }; Returns: Json }
      mark_class_milestones_seen: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      mark_first_visit_tour_offered: {
        Args: { p_check_in_id: string; p_staff_name?: string }
        Returns: Json
      }
      mark_guest_pass_used: { Args: { p_pass_id: string }; Returns: Json }
      mark_member_achievement_celebrated: {
        Args: { _achievement_id: string; _achievement_type: string }
        Returns: number
      }
      mark_overdue_event_invoices: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      member_book_kids_care: {
        Args: {
          p_booking_date: string
          p_child_age: number
          p_child_dob: string
          p_child_name: string
          p_end_time: string
          p_parent_notes?: string
          p_pass_id: string
          p_special_instructions?: string
          p_start_time: string
        }
        Returns: Json
      }
      member_cancel_kids_care_booking: {
        Args: { p_booking_id: string; p_reason?: string }
        Returns: Json
      }
      member_link_candidate: { Args: { _user_id: string }; Returns: string }
      member_link_issue_code: {
        Args: { _code: string; _user_id: string }
        Returns: Json
      }
      member_meets_event_eligibility: {
        Args: {
          _eligibility: string
          _eligible_tiers: string[]
          _member: Omit<
            Database["public"]["Tables"]["members"]["Row"],
            Database["public"]["Tables"]["members"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      membership_agreement_alerts: {
        Args: { p_filter?: string; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      membership_agreement_current: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      membership_agreement_renewal_due: {
        Args: { p_member_id: string }
        Returns: string
      }
      membership_agreement_state: {
        Args: { p_member_id?: string }
        Returns: Json
      }
      membership_agreement_state_internal: {
        Args: { p_member_id: string }
        Returns: Json
      }
      membership_application_access: {
        Args: { p_invite?: string }
        Returns: Json
      }
      move_class_booking: {
        Args: { p_booking_id: string; p_target_session_id: string }
        Returns: Json
      }
      my_account_credit_balance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      my_event_intake_forms: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_token: string
          closes_at: string
          event_title: string
          starts_at: string
          submitted_at: string
        }[]
      }
      my_seasonal_class_offer_eligibility: {
        Args: Record<PropertyKey, never>
        Returns: {
          key: string
          reason: string
        }[]
      }
      my_seasonal_guest_credits: {
        Args: Record<PropertyKey, never>
        Returns: {
          booking_id: string
          booking_status: string
          class_name: string
          expires_at: string
          guest_name: string
          id: string
          session_date: string
          start_time: string
          status: string
        }[]
      }
      offer_event_waitlist_seat: {
        Args: { _waitlist_id: string }
        Returns: Json
      }
      operations_add_round: {
        Args: { p_due: string; p_shift: string }
        Returns: string
      }
      operations_begin_round: { Args: { p_round: string }; Returns: undefined }
      operations_can_manage: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      operations_can_work: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      operations_day: {
        Args: { p_date: string; p_kind: string }
        Returns: Json
      }
      operations_fill_round: {
        Args: { p_frequency: string; p_round: string }
        Returns: undefined
      }
      operations_history: {
        Args: { p_limit?: number; p_offset?: number; p_task?: string }
        Returns: Json
      }
      operations_inspect_task: {
        Args: {
          p_note: string
          p_outcome: string
          p_task: string
          p_version: number
        }
        Returns: undefined
      }
      operations_open_shift: {
        Args: { p_date: string; p_kind: string }
        Returns: string
      }
      operations_record_task: {
        Args: {
          p_initials: string
          p_note?: string
          p_staff?: string
          p_status: string
          p_task: string
          p_version: number
        }
        Returns: undefined
      }
      operations_report: {
        Args: { p_from: string; p_to: string }
        Returns: Json
      }
      operations_save_template: {
        Args: {
          p_active?: boolean
          p_area: string
          p_department: string
          p_frequency: string
          p_id: string
          p_label: string
        }
        Returns: string
      }
      operations_save_timetable: {
        Args: {
          p_end: string
          p_kind: string
          p_rounds: string[]
          p_start: string
        }
        Returns: undefined
      }
      operations_sync_appointments: {
        Args: { p_shift: string }
        Returns: undefined
      }
      own_member_not_suspended: {
        Args: { p_member_id: string }
        Returns: boolean
      }
      phone_message_clean: {
        Args: { p: string; p_max: number }
        Returns: string
      }
      phone_message_record: {
        Args: {
          p_action_taken: string
          p_call_at?: string
          p_callback_number: string
          p_caller_name: string
          p_email: string
          p_reason: string
          p_requested: string
          p_routed_to: string
          p_staff_name: string
          p_status: string
          p_urgency: string
        }
        Returns: string
      }
      phone_message_update: {
        Args: {
          p_action_taken: string
          p_message: string
          p_routed_to: string
          p_staff_name: string
          p_status: string
        }
        Returns: undefined
      }
      phone_sms_consent: { Args: { _phone: string }; Returns: boolean }
      phone_tail: { Args: { _p: string }; Returns: string }
      post_concierge_auto_reply: {
        Args: { p_conversation_id: string; p_message: string }
        Returns: string
      }
      prepare_freeze_billing_resume: {
        Args: { p_early?: boolean; p_freeze_id: string }
        Returns: Json
      }
      preview_marketing_contacts: { Args: { rows: Json }; Returns: Json }
      preview_private_event_financial_import: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      private_event_conflicts: {
        Args: {
          p_date: string
          p_end: string
          p_exclude_event?: string
          p_start: string
        }
        Returns: {
          end_time: string
          label: string
          source: string
          start_time: string
        }[]
      }
      process_member_scan: {
        Args: {
          p_auto_check_in?: boolean
          p_device_type?: string
          p_member_id_text: string
          p_override?: boolean
          p_override_reason?: string
          p_scanned_by: string
        }
        Returns: Json
      }
      pt_add_existing_package: {
        Args: {
          p_activated_at: string
          p_expires_at: string
          p_financial_status?: string
          p_format: Database["public"]["Enums"]["pt_format"]
          p_idempotency_key: string
          p_internal_notes?: string
          p_new_revenue_cents?: number
          p_notes?: string
          p_original_purchase_date?: string
          p_outstanding_cents?: number
          p_pack_id: string
          p_pack_name: string
          p_package_value_cents?: number
          p_paid_cents?: number
          p_sessions_original: number
          p_sessions_remaining: number
          p_sessions_used: number
          p_source_reference?: string
          p_source_system?: string
          p_source_type?: string
          p_user_id: string
        }
        Returns: Json
      }
      pt_adjust_pass_balance: {
        Args: {
          p_adjustment_type?: string
          p_delta: number
          p_new_expires_at?: string
          p_pass_id: string
          p_reason: string
        }
        Returns: Json
      }
      pt_apply_dues_covered_installments: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pt_apply_past_appointments: {
        Args: {
          p_appointment_ids: string[]
          p_pass_id: string
          p_reason?: string
        }
        Returns: Json
      }
      pt_apply_sale_financials: {
        Args: { p_idempotency_key: string }
        Returns: undefined
      }
      pt_apply_session_delta: {
        Args: {
          p_actor?: string
          p_appointment_id?: string
          p_delta: number
          p_event_type: string
          p_grow_total?: boolean
          p_idempotency_key?: string
          p_pass_id: string
          p_reason: string
          p_reverses_usage_id?: string
          p_used_at?: string
        }
        Returns: Json
      }
      pt_assert_client_request_allowed: {
        Args: { _instructor_id: string }
        Returns: undefined
      }
      pt_attach_plan_schedule: {
        Args: { p_first_autopay: string; p_idempotency_key: string }
        Returns: Json
      }
      pt_auto_consume_past_reservations: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      pt_available_slots: {
        Args: {
          p_from: string
          p_instructor_id: string
          p_location_id?: string
          p_session_type_id: string
          p_step_minutes?: number
          p_to: string
          p_user_id?: string
        }
        Returns: Json
      }
      pt_bind_plan_subscription: {
        Args: { p_sale_ref: string; p_subscription_id: string }
        Returns: Json
      }
      pt_build_custom_plan_schedule: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_installment_count: number
          p_sale_date?: string
          p_total_cents: number
        }
        Returns: Json
      }
      pt_build_plan_schedule: {
        Args: {
          p_first_autopay: string
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
          p_sale_date?: string
        }
        Returns: Json
      }
      pt_build_plan_schedule_v2: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
          p_sale_date?: string
        }
        Returns: Json
      }
      pt_build_plan_schedule_v3: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_installment_count?: number
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
          p_sale_date?: string
        }
        Returns: Json
      }
      pt_can_coach_client: {
        Args: { _client: string; _uid: string }
        Returns: boolean
      }
      pt_can_manage_appointment: {
        Args: { _instructor_id: string; _uid: string }
        Returns: boolean
      }
      pt_can_view_client: {
        Args: { _client: string; _uid: string }
        Returns: boolean
      }
      pt_cancel_outcome_consumes: {
        Args: { p_outcome: string }
        Returns: boolean
      }
      pt_check_appointment_conflict:
        | {
            Args: {
              p_ends_at: string
              p_exclude_id?: string
              p_instructor_id?: string
              p_location_id?: string
              p_starts_at: string
            }
            Returns: Json
          }
        | {
            Args: {
              p_ends_at: string
              p_exclude_id?: string
              p_format?: Database["public"]["Enums"]["pt_format"]
              p_instructor_id?: string
              p_location_id?: string
              p_starts_at: string
            }
            Returns: Json
          }
      pt_check_appointment_conflict_core: {
        Args: {
          p_ends_at: string
          p_exclude_id?: string
          p_format?: Database["public"]["Enums"]["pt_format"]
          p_instructor_id?: string
          p_location_id?: string
          p_starts_at: string
        }
        Returns: Json
      }
      pt_check_in_appointment: {
        Args: { p_appointment_id: string; p_start?: boolean }
        Returns: Json
      }
      pt_check_slot: {
        Args: {
          p_ends_at: string
          p_exclude_id?: string
          p_format?: Database["public"]["Enums"]["pt_format"]
          p_instructor_id?: string
          p_location_id?: string
          p_session_type_id?: string
          p_starts_at: string
          p_user_id?: string
        }
        Returns: Json
      }
      pt_check_slot_core: {
        Args: {
          p_ends_at: string
          p_exclude_id?: string
          p_format?: Database["public"]["Enums"]["pt_format"]
          p_instructor_id?: string
          p_location_id?: string
          p_session_type_id?: string
          p_starts_at: string
          p_user_id?: string
        }
        Returns: Json
      }
      pt_client_booking_admin_state: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pt_client_published_day_windows: {
        Args: { p_date: string; p_trainer: string }
        Returns: {
          source: string
          win_end: string
          win_start: string
        }[]
      }
      pt_client_request_options: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pt_client_request_times: {
        Args: {
          p_days?: number
          p_from?: string
          p_session_type_id: string
          p_trainer_id: string
        }
        Returns: Json
      }
      pt_client_request_times_all: {
        Args: { p_days?: number; p_from?: string; p_session_type_id: string }
        Returns: Json
      }
      pt_client_slot_is_full: {
        Args: {
          p_session_type_id: string
          p_start: string
          p_trainer_id: string
          p_uid: string
        }
        Returns: boolean
      }
      pt_client_slot_is_open: {
        Args: {
          p_session_type_id: string
          p_start: string
          p_trainer_id: string
          p_uid: string
        }
        Returns: boolean
      }
      pt_client_time_is_waitlist_only: {
        Args: { p_end: string; p_start: string; p_trainer: string }
        Returns: boolean
      }
      pt_complete_session: {
        Args: { p_appointment_id: string; p_deduct?: boolean; p_note?: Json }
        Returns: Json
      }
      pt_complete_task: {
        Args: { p_completed?: boolean; p_task_id: string }
        Returns: Json
      }
      pt_correct_payment: {
        Args: {
          p_corrected_value: string
          p_correction_type: string
          p_field_name: string
          p_payment_id: string
          p_reason: string
        }
        Returns: Json
      }
      pt_create_invoice: {
        Args: {
          p_appointment_ids?: string[]
          p_custom_lines?: Json
          p_discount_cents?: number
          p_due_date?: string
          p_internal_notes?: string
          p_notes?: string
          p_pass_id?: string
          p_tax_cents?: number
          p_user_id: string
        }
        Returns: Json
      }
      pt_custom_plan_schedule_preview: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_installment_count: number
          p_total_cents: number
        }
        Returns: Json
      }
      pt_effective_client_booking_mode: {
        Args: { _instructor_id: string }
        Returns: string
      }
      pt_eligible_past_appointments: {
        Args: { p_user_id: string }
        Returns: {
          already_applied: boolean
          amount_due_cents: number
          format: Database["public"]["Enums"]["pt_format"]
          id: string
          instructor_id: string
          pass_id: string
          payment_status: string
          session_type_id: string
          starts_at: string
          status: string
        }[]
      }
      pt_fail_sale_intent: {
        Args: { p_error: string; p_idempotency_key: string }
        Returns: {
          activated_at: string
          amount_charged_cents: number | null
          amount_due_at_sale_cents: number | null
          amount_due_today_cents: number | null
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          created_by: string | null
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          finalize_error: string | null
          finalized_at: string | null
          first_installment_date: string | null
          first_payment_method: string | null
          first_payment_override_cents: number | null
          first_payment_reference: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          idempotency_key: string
          installment_cents: number | null
          installment_count: number | null
          installment_count_override: number | null
          intended_billing_day: number | null
          new_revenue_cents: number | null
          notes: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          paid_at: string | null
          pass_ids: string[]
          payment_method: string
          payment_plan_name_snapshot: string | null
          payment_plan_template_id: string | null
          plan_total_cents: number | null
          planned_schedule: Json | null
          previously_paid_cents: number | null
          price_override_cents: number | null
          quantity: number
          sale_type: string
          sessions_override: number | null
          sessions_per_pack: number
          source_reference: string | null
          source_system: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          unit_price_cents: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pt_sale_intents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_failed_obligations: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_finalize_package_sale: {
        Args: { p_actor?: string; p_idempotency_key: string }
        Returns: Json
      }
      pt_group_slot_occupancy: {
        Args: {
          p_ends_at: string
          p_format?: Database["public"]["Enums"]["pt_format"]
          p_instructor_id?: string
          p_starts_at: string
        }
        Returns: Json
      }
      pt_historical_unresolved_list: {
        Args: Record<PropertyKey, never>
        Returns: {
          allocation_count: number
          amount_due_cents: number
          consumed_usage_count: number
          eligible_pack_name: string
          eligible_pass_id: string
          eligible_sessions_remaining: number
          format: string
          id: string
          instructor_id: string
          invoice_count: number
          needs_review: boolean
          pack_name: string
          package_deducted: boolean
          pass_id: string
          payment_status: string
          reservation_state: string
          review_reasons: string[]
          session_type_name: string
          sessions_remaining: number
          sessions_total: number
          starts_at: string
          status: string
          user_id: string
        }[]
      }
      pt_instant_booking_ready: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pt_is_client: { Args: { _uid: string }; Returns: boolean }
      pt_is_desk: { Args: { _uid: string }; Returns: boolean }
      pt_is_financial_manager: { Args: { _uid: string }; Returns: boolean }
      pt_is_financial_staff: { Args: { _uid: string }; Returns: boolean }
      pt_is_pt_trainer: { Args: { _instructor_id: string }; Returns: boolean }
      pt_is_service_or_financial: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pt_is_staff: { Args: { _uid: string }; Returns: boolean }
      pt_is_staff_or_desk: { Args: { _uid: string }; Returns: boolean }
      pt_link_payment_plan: {
        Args: {
          p_installment_cents: number
          p_installments_paid: number
          p_next_payment_date?: string
          p_pass_ids: string[]
          p_status?: string
          p_subscription_id: string
          p_total_cents: number
          p_total_installments: number
        }
        Returns: Json
      }
      pt_log_renewal_reminder: {
        Args: { p_note?: string; p_pass_id: string }
        Returns: Json
      }
      pt_manual_consume_session: {
        Args: { p_pass_id: string; p_quantity?: number; p_reason?: string }
        Returns: Json
      }
      pt_manual_waitlist_slot_eligible: {
        Args: {
          p_start: string
          p_trainer: string
          p_type: string
          p_uid: string
        }
        Returns: boolean
      }
      pt_manual_waitlist_window_valid: {
        Args: { p_date: string; p_time: string; p_trainer: string }
        Returns: boolean
      }
      pt_mark_no_show: {
        Args: {
          p_appointment_id: string
          p_consume?: boolean
          p_override_reason?: string
          p_reason?: string
        }
        Returns: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pt_appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_materialize_plan_installments: {
        Args: { p_idempotency_key: string; p_subscription_id?: string }
        Returns: Json
      }
      pt_move_appointment: {
        Args: {
          p_appointment_id: string
          p_clear_instructor?: boolean
          p_duration_minutes?: number
          p_force?: boolean
          p_instructor_id?: string
          p_location_id?: string
          p_override_reason?: string
          p_reason?: string
          p_starts_at?: string
        }
        Returns: Json
      }
      pt_move_preference: { Args: { p_remember?: boolean }; Returns: Json }
      pt_my_client_booking: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_my_financial_history: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      pt_my_instructor_id: { Args: { _uid: string }; Returns: string }
      pt_my_portal: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_my_requests: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_my_waitlist: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_open_sale_intent: {
        Args: {
          p_activated_at: string
          p_expires_at: string
          p_format: Database["public"]["Enums"]["pt_format"]
          p_idempotency_key: string
          p_notes?: string
          p_pack_id?: string
          p_pack_name: string
          p_payment_method: string
          p_quantity: number
          p_sessions_per_pack: number
          p_unit_price_cents: number
          p_user_id: string
        }
        Returns: {
          activated_at: string
          amount_charged_cents: number | null
          amount_due_at_sale_cents: number | null
          amount_due_today_cents: number | null
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          created_by: string | null
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          finalize_error: string | null
          finalized_at: string | null
          first_installment_date: string | null
          first_payment_method: string | null
          first_payment_override_cents: number | null
          first_payment_reference: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          idempotency_key: string
          installment_cents: number | null
          installment_count: number | null
          installment_count_override: number | null
          intended_billing_day: number | null
          new_revenue_cents: number | null
          notes: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          paid_at: string | null
          pass_ids: string[]
          payment_method: string
          payment_plan_name_snapshot: string | null
          payment_plan_template_id: string | null
          plan_total_cents: number | null
          planned_schedule: Json | null
          previously_paid_cents: number | null
          price_override_cents: number | null
          quantity: number
          sale_type: string
          sessions_override: number | null
          sessions_per_pack: number
          source_reference: string | null
          source_system: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          unit_price_cents: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pt_sale_intents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_open_sale_intent_v2: {
        Args: {
          p_activated_at?: string
          p_amount_due_today_cents?: number
          p_expires_at?: string
          p_first_installment_date?: string
          p_idempotency_key: string
          p_installment_cents?: number
          p_installment_count?: number
          p_notes?: string
          p_override_reason?: string
          p_pack_id: string
          p_payment_method?: string
          p_payment_plan_template_id?: string
          p_price_override_cents?: number
          p_quantity?: number
          p_sale_type?: string
          p_sessions_override?: number
          p_user_id: string
        }
        Returns: {
          activated_at: string
          amount_charged_cents: number | null
          amount_due_at_sale_cents: number | null
          amount_due_today_cents: number | null
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          created_by: string | null
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          finalize_error: string | null
          finalized_at: string | null
          first_installment_date: string | null
          first_payment_method: string | null
          first_payment_override_cents: number | null
          first_payment_reference: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          idempotency_key: string
          installment_cents: number | null
          installment_count: number | null
          installment_count_override: number | null
          intended_billing_day: number | null
          new_revenue_cents: number | null
          notes: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          paid_at: string | null
          pass_ids: string[]
          payment_method: string
          payment_plan_name_snapshot: string | null
          payment_plan_template_id: string | null
          plan_total_cents: number | null
          planned_schedule: Json | null
          previously_paid_cents: number | null
          price_override_cents: number | null
          quantity: number
          sale_type: string
          sessions_override: number | null
          sessions_per_pack: number
          source_reference: string | null
          source_system: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          unit_price_cents: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pt_sale_intents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_outstanding_balance: { Args: { p_user_id: string }; Returns: Json }
      pt_override_appointment_consequence: {
        Args: { p_action: string; p_appointment_id: string; p_reason?: string }
        Returns: Json
      }
      pt_pass_history: {
        Args: { p_pass_id: string }
        Returns: {
          actor: string
          appointment_id: string
          delta: number
          event_type: string
          occurred_at: string
          reason: string
          related_pass_id: string
          sessions_after: number
          sessions_before: number
          source: string
        }[]
      }
      pt_pass_reserved_count: { Args: { p_pass_id: string }; Returns: number }
      pt_person_relationship: { Args: { _user_id: string }; Returns: string }
      pt_pick_pass_for_appointment: {
        Args: {
          p_appt: Omit<
            Database["public"]["Tables"]["pt_appointments"]["Row"],
            Database["public"]["Tables"]["pt_appointments"]["ComputedFields"]
          >
        }
        Returns: string
      }
      pt_plan_apply_session_hold: {
        Args: { p_idempotency_key: string }
        Returns: Json
      }
      pt_plan_cancel_future_installments: {
        Args: {
          p_actor: string
          p_installment_numbers: number[]
          p_pass_id: string
          p_reason: string
        }
        Returns: Json
      }
      pt_plan_reschedule: {
        Args: {
          p_apply?: boolean
          p_installment_number: number
          p_mode?: string
          p_new_date: string
          p_pass_id: string
          p_reason?: string
        }
        Returns: Json
      }
      pt_plan_schedule_dates: {
        Args: {
          p_count: number
          p_first: string
          p_interval: number
          p_unit: string
        }
        Returns: string[]
      }
      pt_plan_schedule_preview: {
        Args: {
          p_first_autopay: string
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
          p_sale_date?: string
        }
        Returns: Json
      }
      pt_plan_schedule_preview_v2: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
        }
        Returns: Json
      }
      pt_plan_schedule_preview_v3: {
        Args: {
          p_first_autopay: string
          p_first_payment_cents?: number
          p_installment_count?: number
          p_pack_id: string
          p_plan_id: string
          p_quantity: number
        }
        Returns: Json
      }
      pt_plan_set_future_payment_method: {
        Args: {
          p_brand?: string
          p_last4?: string
          p_pass_id: string
          p_payment_method_id: string
        }
        Returns: Json
      }
      pt_promo_is_member: { Args: { p_user: string }; Returns: boolean }
      pt_promo_my_audience: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      pt_promo_packs: {
        Args: { p_promo: string }
        Returns: {
          expiration_days: number
          id: string
          name: string
          price_cents: number
          promo_audience: string
          sale_ends_at: string
          sessions: number
          sold_out: boolean
        }[]
      }
      pt_promo_plans: {
        Args: { p_promo: string }
        Returns: {
          amount_due_at_sale_cents: number
          final_installment_cents: number
          id: string
          installment_cents: number
          installment_count: number
          pack_id: string
          plan_total_cents: number
          session_release: number[]
        }[]
      }
      pt_recalc_invoice: { Args: { p_invoice_id: string }; Returns: undefined }
      pt_reconcile_installment: {
        Args: {
          p_amount_cents?: number
          p_failure_reason?: string
          p_occurred_at?: string
          p_outcome: string
          p_payment_intent_id?: string
          p_stripe_invoice_id: string
          p_subscription_id: string
        }
        Returns: Json
      }
      pt_record_historical_session: {
        Args: {
          p_idempotency_key?: string
          p_instructor_id?: string
          p_note?: string
          p_pass_id: string
          p_quantity: number
          p_reason: string
          p_session_date: string
        }
        Returns: Json
      }
      pt_record_installment_payment: {
        Args: {
          p_amount_cents: number
          p_paid_at?: string
          p_payment_intent_id?: string
          p_stripe_invoice_id: string
          p_subscription_id: string
        }
        Returns: Json
      }
      pt_record_invoice_payment: {
        Args: {
          p_amount_cents: number
          p_idempotency_key?: string
          p_invoice_id: string
          p_method: string
          p_note?: string
          p_paid_at?: string
          p_reference?: string
          p_stripe_payment_intent_id?: string
        }
        Returns: Json
      }
      pt_record_refund: {
        Args: {
          p_amount_cents: number
          p_idempotency_key?: string
          p_method?: string
          p_payment_id: string
          p_reason: string
          p_stripe_refund_id?: string
        }
        Returns: Json
      }
      pt_record_sale_payment: {
        Args: {
          p_amount_cents: number
          p_idempotency_key: string
          p_stripe_payment_intent_id: string
        }
        Returns: {
          activated_at: string
          amount_charged_cents: number | null
          amount_due_at_sale_cents: number | null
          amount_due_today_cents: number | null
          catalog_price_cents: number | null
          catalog_sessions: number | null
          created_at: string
          created_by: string | null
          expires_at: string
          final_installment_cents: number | null
          final_payment_date: string | null
          finalize_error: string | null
          finalized_at: string | null
          first_installment_date: string | null
          first_payment_method: string | null
          first_payment_override_cents: number | null
          first_payment_reference: string | null
          format: Database["public"]["Enums"]["pt_format"]
          frequency_interval: number | null
          frequency_unit: string | null
          future_installment_count: number | null
          historical_value_cents: number | null
          id: string
          idempotency_key: string
          installment_cents: number | null
          installment_count: number | null
          installment_count_override: number | null
          intended_billing_day: number | null
          new_revenue_cents: number | null
          notes: string | null
          override_at: string | null
          override_by: string | null
          override_reason: string | null
          pack_id: string | null
          pack_name: string
          paid_at: string | null
          pass_ids: string[]
          payment_method: string
          payment_plan_name_snapshot: string | null
          payment_plan_template_id: string | null
          plan_total_cents: number | null
          planned_schedule: Json | null
          previously_paid_cents: number | null
          price_override_cents: number | null
          quantity: number
          sale_type: string
          sessions_override: number | null
          sessions_per_pack: number
          source_reference: string | null
          source_system: string | null
          status: string
          stripe_payment_intent_id: string | null
          stripe_subscription_id: string | null
          unit_price_cents: number
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "pt_sale_intents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_record_session_payment: {
        Args: {
          p_amount_cents?: number
          p_appointment_ids: string[]
          p_idempotency_key?: string
          p_method: string
          p_note?: string
          p_paid_at?: string
          p_reference?: string
          p_stripe_payment_intent_id?: string
        }
        Returns: Json
      }
      pt_register_failed_installment: {
        Args: {
          p_amount_cents: number
          p_customer_id: string
          p_failure_code?: string
          p_failure_reason?: string
          p_stripe_invoice_id: string
          p_subscription_id: string
        }
        Returns: Json
      }
      pt_request_can_act: {
        Args: {
          _r: Omit<
            Database["public"]["Tables"]["training_requests"]["Row"],
            Database["public"]["Tables"]["training_requests"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      pt_request_client_cancel: {
        Args: { p_request_id: string }
        Returns: undefined
      }
      pt_request_client_change: {
        Args: {
          p_request_id: string
          p_slot_starts_at: string
          p_trainer_id: string
        }
        Returns: undefined
      }
      pt_request_confirm: {
        Args: {
          p_confirm_time?: string
          p_force?: boolean
          p_override_reason?: string
          p_request_id: string
          p_use_alternate?: boolean
        }
        Returns: Json
      }
      pt_request_convert_inquiry: {
        Args: { p_client_user_id: string; p_request_id: string }
        Returns: {
          admin_notes: string | null
          alt_date: string | null
          alt_note: string | null
          alt_time: string | null
          alt_trainer_id: string | null
          appointment_id: string | null
          client_note: string | null
          client_user_id: string | null
          confirmation_outcome: string | null
          confirmed_starts_at: string | null
          confirmed_trainer_id: string | null
          converted_at: string | null
          converted_by: string | null
          created_at: string
          decline_reason: string | null
          earliest_time: string | null
          email: string
          experience_level: string | null
          flexibility: string
          flexibility_note: string | null
          full_name: string
          goals: string | null
          id: string
          is_member: boolean
          latest_time: string | null
          offered_at: string | null
          offered_by: string | null
          origin: string
          phone: string
          preferred_date: string | null
          preferred_time: string | null
          preferred_times: string | null
          pt_session_type_id: string | null
          request_kind: string
          request_status: string
          requested_slot_at: string | null
          requested_trainer_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          service: string
          status: string
          submitted_by_user_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "training_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_request_create: {
        Args: {
          p_client_note?: string
          p_earliest_time?: string
          p_flexibility?: string
          p_flexibility_note?: string
          p_latest_time?: string
          p_preferred_date?: string
          p_preferred_time?: string
          p_session_type_id: string
          p_slot_starts_at?: string
          p_trainer_id: string
        }
        Returns: string
      }
      pt_request_is_manager: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      pt_request_role: { Args: Record<PropertyKey, never>; Returns: string }
      pt_request_update: {
        Args: {
          p_action: string
          p_alt_date?: string
          p_alt_time?: string
          p_client_user_id?: string
          p_reason?: string
          p_request_id: string
          p_session_type_id?: string
          p_trainer_id?: string
        }
        Returns: {
          admin_notes: string | null
          alt_date: string | null
          alt_note: string | null
          alt_time: string | null
          alt_trainer_id: string | null
          appointment_id: string | null
          client_note: string | null
          client_user_id: string | null
          confirmation_outcome: string | null
          confirmed_starts_at: string | null
          confirmed_trainer_id: string | null
          converted_at: string | null
          converted_by: string | null
          created_at: string
          decline_reason: string | null
          earliest_time: string | null
          email: string
          experience_level: string | null
          flexibility: string
          flexibility_note: string | null
          full_name: string
          goals: string | null
          id: string
          is_member: boolean
          latest_time: string | null
          offered_at: string | null
          offered_by: string | null
          origin: string
          phone: string
          preferred_date: string | null
          preferred_time: string | null
          preferred_times: string | null
          pt_session_type_id: string | null
          request_kind: string
          request_status: string
          requested_slot_at: string | null
          requested_trainer_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          service: string
          status: string
          submitted_by_user_id: string | null
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "training_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_reschedule_appointment: {
        Args: {
          p_appointment_id: string
          p_clear_instructor?: boolean
          p_duration_minutes?: number
          p_force?: boolean
          p_instructor_id?: string
          p_location_id?: string
          p_override_reason?: string
          p_reason?: string
          p_starts_at?: string
        }
        Returns: Json
      }
      pt_reservation_consume: {
        Args: {
          p_actor: string
          p_appointment_id: string
          p_key: string
          p_reason: string
        }
        Returns: Json
      }
      pt_reservation_release: {
        Args: { p_actor: string; p_appointment_id: string; p_reason: string }
        Returns: boolean
      }
      pt_resolve_failed_obligation: {
        Args: {
          p_amount_cents: number
          p_dunning_id: string
          p_method: string
          p_note?: string
          p_reference?: string
        }
        Returns: Json
      }
      pt_resolve_historical_appointment: {
        Args: { p_appointment_id: string; p_note?: string; p_outcome: string }
        Returns: Json
      }
      pt_resolve_historical_appointment_v2: {
        Args: {
          p_appointment_id: string
          p_note?: string
          p_outcome: string
          p_use_package?: boolean
        }
        Returns: Json
      }
      pt_resolve_historical_appointments_batch: {
        Args: {
          p_ids: string[]
          p_note?: string
          p_outcome: string
          p_use_package?: boolean
        }
        Returns: Json
      }
      pt_restore_trainer_schedule_row: {
        Args: { p_history_id: string }
        Returns: Json
      }
      pt_sale_payment_record: {
        Args: { p_idempotency_key: string }
        Returns: string
      }
      pt_schedule_pending_requests: {
        Args: { p_from: string; p_to: string }
        Returns: {
          client_name: string
          duration_minutes: number
          id: string
          request_status: string
          session_name: string
          session_type_id: string
          starts_at: string
          trainer_id: string
        }[]
      }
      pt_schedule_waitlist: {
        Args: { p_from: string; p_to: string }
        Returns: {
          preferred_date: string
          preferred_time: string
          trainer_id: string
          waiting: number
        }[]
      }
      pt_schedule_waitlist_entries: {
        Args: { p_from: string; p_to: string }
        Returns: {
          client_name: string
          client_user_id: string
          created_at: string
          email: string
          id: string
          line_position: number
          notes: string
          phone: string
          preferred_date: string
          preferred_time: string
          session_name: string
          session_type_id: string
          status: string
          trainer_id: string
        }[]
      }
      pt_send_invoice: {
        Args: { p_invoice_id: string; p_recipient?: string }
        Returns: Json
      }
      pt_set_client_booking_mode: { Args: { p_mode: string }; Returns: string }
      pt_set_package_deduction: {
        Args: { p_appointment_id: string; p_deduct: boolean }
        Returns: Json
      }
      pt_set_pass_status: {
        Args: { p_pass_id: string; p_reason: string; p_status: string }
        Returns: Json
      }
      pt_set_past_attendance: {
        Args: { p_appointment_id: string; p_attended: boolean }
        Returns: {
          amount_due_cents: number
          availability_override_at: string | null
          availability_override_by: string | null
          availability_override_detail: Json | null
          availability_override_reason: string | null
          booked_by_admin_id: string | null
          cancel_credit_outcome: string | null
          cancel_outcome_reason: string | null
          cancel_overridden_at: string | null
          cancel_override_by: string | null
          cancel_override_reason: string | null
          cancel_policy_outcome: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          checked_in_at: string | null
          checked_in_by: string | null
          completed_at: string | null
          completed_by: string | null
          confirmation_email_sent_at: string | null
          confirmation_status: string
          confirmed_at: string | null
          created_at: string
          duration_minutes: number
          ends_at: string
          format: Database["public"]["Enums"]["pt_format"]
          historical_resolution: string | null
          historical_resolution_note: string | null
          historical_resolved_at: string | null
          historical_resolved_by: string | null
          id: string
          instructor_id: string | null
          internal_notes: string | null
          is_waitlist: boolean
          live_state: NonNullable<Json>
          location_id: string | null
          no_show_at: string | null
          no_show_consumed: boolean
          notes: string | null
          package_deducted: boolean
          package_deducted_at: string | null
          paid_at: string | null
          pass_id: string | null
          payment_method: string | null
          payment_note: string | null
          payment_status: string
          pre_session_note: string | null
          pre_session_note_updated_at: string | null
          prep_checklist: NonNullable<Json>
          reschedule_note: string | null
          reservation_resolved_at: string | null
          reservation_state: string
          reserved_at: string | null
          session_type_id: string | null
          started_at: string | null
          started_by: string | null
          starts_at: string
          status: Database["public"]["Enums"]["pt_appointment_status"]
          stripe_payment_intent_id: string | null
          updated_at: string
          usage_id: string | null
          user_id: string
          waitlist_position: number | null
        }
        SetofOptions: {
          from: "*"
          to: "pt_appointments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pt_set_trainer_client_booking_mode: {
        Args: { p_instructor_id: string; p_mode: string }
        Returns: string
      }
      pt_settle_with_package: {
        Args: {
          p_appointment_ids: string[]
          p_pass_id: string
          p_reason?: string
        }
        Returns: Json
      }
      pt_single_session_price_cents: {
        Args: {
          p_session_type_id: string
          p_trainer_id: string
          p_user: string
        }
        Returns: number
      }
      pt_slot_hard_conflict: { Args: { p: Json }; Returns: boolean }
      pt_team_client_basics: {
        Args: Record<PropertyKey, never>
        Returns: {
          expires_at: string
          name: string
          pack_name: string
          pass_id: string
          sessions_remaining: number
          sessions_total: number
          user_id: string
        }[]
      }
      pt_trainer_day_windows: {
        Args: { p_date: string; p_instructor_id: string }
        Returns: {
          source: string
          win_end: string
          win_start: string
        }[]
      }
      pt_trainer_day_windows_public: {
        Args: { p_date: string; p_instructor_id: string }
        Returns: {
          source: string
          win_end: string
          win_start: string
        }[]
      }
      pt_trainer_has_schedule: {
        Args: { p_instructor_id: string }
        Returns: boolean
      }
      pt_trainer_readiness: { Args: Record<PropertyKey, never>; Returns: Json }
      pt_transfer_pass_sessions: {
        Args: {
          p_from_pass_id: string
          p_reason: string
          p_sessions: number
          p_to_pass_id: string
        }
        Returns: Json
      }
      pt_unresolved_past_appointments: {
        Args: Record<PropertyKey, never>
        Returns: {
          consumed_usage_count: number
          format: string
          id: string
          instructor_id: string
          pack_name: string
          package_deducted: boolean
          pass_id: string
          sessions_remaining: number
          sessions_total: number
          starts_at: string
          status: string
          user_id: string
        }[]
      }
      pt_void_invoice: {
        Args: { p_invoice_id: string; p_reason: string }
        Returns: Json
      }
      pt_waitlist_join: {
        Args: {
          p_notes?: string
          p_session_type_id: string
          p_starts_at: string
          p_trainer_id: string
        }
        Returns: string
      }
      pt_waitlist_leave: { Args: { p_id: string }; Returns: undefined }
      pt_waitlist_matches: {
        Args: {
          p_ends_at: string
          p_instructor_id: string
          p_session_type_id?: string
          p_starts_at: string
        }
        Returns: Json
      }
      pt_waitlist_promote: { Args: { p_id: string }; Returns: string }
      pt_waive_sessions: {
        Args: { p_appointment_ids: string[]; p_reason: string }
        Returns: Json
      }
      publish_schedule_week: { Args: { p_week_start: string }; Returns: number }
      recalc_event_invoice: {
        Args: { p_invoice_id: string }
        Returns: undefined
      }
      recompute_marketing_contact_segment: {
        Args: { _email: string }
        Returns: undefined
      }
      reconcile_and_generate_class_sessions: {
        Args: { _start_date?: string; _weeks_ahead?: number }
        Returns: {
          sessions_created: number
          sessions_hidden: number
          sessions_skipped: number
          sessions_updated: number
        }[]
      }
      record_body_roller_open: {
        Args: { _email: string; _kind: string }
        Returns: undefined
      }
      record_cafe_cash_purchase: {
        Args: {
          _amount_cents: number
          _member_id: string
          _payment_intent_id: string
          _reason: string
        }
        Returns: string
      }
      record_campaign_sms_tap: { Args: { p_code: string }; Returns: string }
      record_marketing_email_event: {
        Args: {
          p_at?: string
          p_campaign_id: string
          p_detail?: string
          p_email: string
          p_event: string
          p_url?: string
        }
        Returns: undefined
      }
      record_sms_phone_choice: {
        Args: {
          _event_at?: string
          _event_id?: string
          _opt_in: boolean
          _phone: string
          _source: string
        }
        Returns: undefined
      }
      record_spa_client_package: {
        Args: {
          p_created_by?: string
          p_member_id: string
          p_package_id: string
          p_payment_intent_id: string
          p_price_paid_cents: number
          p_processing_fee_cents: number
          p_source?: string
          p_user_id: string
        }
        Returns: {
          created_at: string
          created_by_user_id: string | null
          expires_on: string | null
          id: string
          member_id: string | null
          notes: string | null
          package_id: string | null
          package_name: string
          payment_intent_id: string | null
          price_paid_cents: number
          processing_fee_cents: number
          purchased_at: string
          service_key: string
          sessions_total: number
          source: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "spa_client_packages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      record_unfinished_checkout: {
        Args: {
          _category: string
          _email: string
          _first_name: string
          _item_id: string
          _item_key: string
          _item_kind: string
          _item_name: string
          _source_id: string
          _source_table: string
          _user_id: string
        }
        Returns: string
      }
      redeem_cafe_credit: {
        Args: {
          _cafe_order_id: string
          _cart_items: Json
          _cash_to_apply_cents: number
          _member_id: string
        }
        Returns: Json
      }
      redeem_class_gift_card: { Args: { _code: string }; Returns: Json }
      redeem_gift_card: {
        Args: {
          p_amount_cents: number
          p_applied_to_id?: string
          p_applied_to_type?: string
          p_code: string
          p_notes?: string
        }
        Returns: Json
      }
      redeem_guest_pass_credit: {
        Args: {
          p_guest_email: string
          p_guest_first_name: string
          p_guest_last_name: string
          p_guest_phone: string
          p_visit_date: string
        }
        Returns: Json
      }
      redeem_mothers_day_voucher: {
        Args: { p_appointment_id?: string; p_code: string }
        Returns: Json
      }
      redeem_referral_points: {
        Args: { _member_id: string; _points_cost: number; _reward_type: string }
        Returns: Json
      }
      redeem_seasonal_guest_class_credit: {
        Args: {
          _credit_id: string
          _guest_email: string
          _guest_name: string
          _guest_phone: string
          _session_id: string
        }
        Returns: Json
      }
      reevaluate_member_past_due: {
        Args: { p_member_id: string; p_reason?: string }
        Returns: boolean
      }
      referral_email_taken: { Args: { _email: string }; Returns: boolean }
      refresh_instructor_pay_period: {
        Args: { _period_id: string }
        Returns: {
          auto_roll: boolean
          created_at: string
          end_date: string
          id: string
          instructor_id: string
          paid_at: string | null
          paid_by: string | null
          payment_note: string | null
          rate_per_class: number
          start_date: string
          status: string
          total_amount: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "instructor_pay_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      refund_waitlist_hold: {
        Args: { p_waitlist_id: string }
        Returns: undefined
      }
      release_spa_guest_coupon: { Args: { p_id: string }; Returns: undefined }
      remove_card_link_timer: { Args: { _id: string }; Returns: undefined }
      replace_kids_care_hour_slots: {
        Args: { p_date: string; p_slots: Json }
        Returns: undefined
      }
      request_event_guest_seat: {
        Args: {
          _guest_email?: string
          _guest_first_name: string
          _guest_last_name: string
          _guest_phone?: string
          _note?: string
          _slug: string
        }
        Returns: Json
      }
      request_spa_appointment_change: {
        Args: { p_appointment_id: string; p_choice: string; p_note?: string }
        Returns: Json
      }
      reschedule_gift_card: {
        Args: { p_gift_card_id: string; p_new_time: string }
        Returns: Json
      }
      reserve_account_credit: {
        Args: { p_description: string; p_max_cents: number; p_user_id: string }
        Returns: Json
      }
      reserve_class_waitlist_card: {
        Args: { p_rate: string; p_waitlist_id: string }
        Returns: Json
      }
      reserve_event_seat: {
        Args: { _phone?: string; _slug: string }
        Returns: Json
      }
      reserve_spa_guest_checkout: {
        Args: { p_id: string; p_intent: string }
        Returns: string
      }
      reserve_support_acknowledgement: {
        Args: {
          p_closed_key: string
          p_message_id: string
          p_resolve?: boolean
        }
        Returns: Json
      }
      resolve_class_pass_promotion: {
        Args: { _code?: string; _pricing_id: string }
        Returns: {
          discount_type: string
          discount_value: number
          name: string
          promo_code: string
          promotion_id: string
          reason: string
        }[]
      }
      review_billing_reconciliation_item: {
        Args: { p_item_id: string; p_note?: string }
        Returns: undefined
      }
      roll_instructor_pay_periods: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      rollback_private_event_financial_import: {
        Args: { p_financial_id: string }
        Returns: undefined
      }
      schedule_labor_cost: {
        Args: { p_end: string; p_start: string }
        Returns: {
          cost: number
          department: string
          hourly_rate: number
          hours: number
          person_key: string
          person_name: string
        }[]
      }
      sculpt_photo_consent_given: {
        Args: { _user_id: string }
        Returns: boolean
      }
      sculpt_photo_path_allowed: { Args: { _name: string }; Returns: boolean }
      seasonal_class_offer_block_reason: {
        Args: { _email: string; _key: string; _user_id: string }
        Returns: string
      }
      set_account_credit_hold: {
        Args: { p_hold_id: string; p_session_id?: string; p_status: string }
        Returns: undefined
      }
      set_kiosk_pin: { Args: { p_pin: string }; Returns: boolean }
      set_phone_sms_consent: {
        Args: { _opt_in: boolean; _phone: string }
        Returns: undefined
      }
      set_spa_therapist_login: {
        Args: { _on: boolean; _therapist_id: string }
        Returns: string
      }
      settle_membership_dues_payment: {
        Args: {
          p_actor_email?: string
          p_amount_cents: number
          p_member_id: string
          p_note?: string
        }
        Returns: Json
      }
      sign_membership_agreement: {
        Args: {
          p_acknowledged: boolean
          p_initials: Json
          p_member_id: string
          p_mode: string
          p_signature: string
          p_version_id: string
        }
        Returns: string
      }
      sms_phone_is_blocked: { Args: { _phone: string }; Returns: boolean }
      spa_account_matches: {
        Args: {
          p_account_phone: string
          p_first: string
          p_last: string
          p_name: string
          p_phone: string
        }
        Returns: boolean
      }
      spa_assignment_candidates: {
        Args: {
          p_date: string
          p_duration?: number
          p_service_id: string
          p_time: string
        }
        Returns: {
          approved: boolean
          availability_id: string
          available: boolean
          day_minutes: number
          full_name: string
          room_id: string
          therapist_id: string
        }[]
      }
      spa_cancellation_exempt: { Args: { p_name: string }; Returns: boolean }
      spa_closure_conflict_id: {
        Args: {
          p_cleanup: number
          p_date: string
          p_duration: number
          p_exclude?: string
          p_room: string
          p_staff: string
          p_time: string
        }
        Returns: string
      }
      spa_closure_schedule: {
        Args: {
          a: Omit<
            Database["public"]["Tables"]["spa_appointments"]["Row"],
            Database["public"]["Tables"]["spa_appointments"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      spa_copy_booking_source: {
        Args: { p_appointment: string; p_capture: string }
        Returns: undefined
      }
      spa_online_assignment: {
        Args: {
          p_date: string
          p_duration?: number
          p_service_id: string
          p_time: string
        }
        Returns: string
      }
      spa_pair_allows_room: {
        Args: {
          _candidate: string
          _cleanup: number
          _date: string
          _duration: number
          _existing: string
          _room: string
          _staff: string
          _time: string
        }
        Returns: boolean
      }
      spa_sculpt_form_status: {
        Args: { p_appointment_ids: string[] }
        Returns: {
          appointment_id: string
          consent_done: boolean
          intake_appointment_id: string
          intake_done: boolean
          photo_consent: boolean
          provider_ack: boolean
          review_decision: string
          review_state: string
          reviewed_at: string
          reviewed_by_name: string
          screening_level: string
        }[]
      }
      spa_setup_status: {
        Args: { p_appointment_ids?: string[] }
        Returns: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          client_name: string
          email: string
          first_name: string
          has_account: boolean
          intake_kind: string
          is_member: boolean
          needs_card: boolean
          needs_intake: boolean
          needs_waiver: boolean
          phone: string
          provider: string
          service_category: string
          service_name: string
          setup_nudges: Json
          status: string
          user_id: string
        }[]
      }
      spa_source_normalize: { Args: { p_source: Json }; Returns: Json }
      staff_apply_spa_gift_card: {
        Args: { p_apply?: boolean; p_appointment_id: string; p_code: string }
        Returns: Json
      }
      staff_book_spa_room_pair: {
        Args: {
          _approval: string
          _date: string
          _guest_a: Json
          _guest_b: Json
          _notes: string
          _room: string
          _service: string
          _staff_a: string
          _staff_b: string
          _time: string
        }
        Returns: string[]
      }
      staff_book_wellness_appointment: {
        Args: {
          p_appointment_date: string
          p_appointment_time: string
          p_credit_type: string
          p_member_id: string
          p_staff_notes?: string
        }
        Returns: Json
      }
      staff_card_link_status: {
        Args: { p_user_id: string }
        Returns: {
          card_brand: string
          card_last4: string
          completed_at: string
          decline_code: string
          decline_message: string
          sent_at: string
          status: string
        }[]
      }
      staff_complete_spa_change_request: {
        Args: { p_appointment_id: string }
        Returns: undefined
      }
      staff_get_kids_care_children: {
        Args: { _user_id: string }
        Returns: {
          date_of_birth: string
          full_name: string
          id: string
        }[]
      }
      staff_invite_existing_account: {
        Args: { _email: string }
        Returns: {
          is_member: boolean
          name: string
          user_id: string
        }[]
      }
      staff_link_spa_appointment_account: {
        Args: { p_appointment_id: string; p_user_id: string }
        Returns: undefined
      }
      staff_promote_class_waitlist: {
        Args: {
          p_credit_id?: string
          p_method: string
          p_pass_id?: string
          p_payment_intent_id?: string
          p_waitlist_id: string
        }
        Returns: Json
      }
      staff_record_spa_sms_consent: {
        Args: { _phone: string }
        Returns: boolean
      }
      staff_remove_class_waitlist: {
        Args: { p_waitlist_id: string }
        Returns: Json
      }
      staff_set_cafe_ready_time: {
        Args: {
          p_add_minutes?: number
          p_order_id: string
          p_ready_at?: string
        }
        Returns: string
      }
      staff_set_class_booking_attendance: {
        Args: { _booking_id: string; _status: string }
        Returns: Json
      }
      staff_set_event_intake_portal_open: {
        Args: { _event_id: string; _open: boolean }
        Returns: undefined
      }
      staff_set_event_intake_print_status: {
        Args: { _form_id: string; _status: string }
        Returns: undefined
      }
      staff_set_spa_setup_messages: {
        Args: { _auto: boolean }
        Returns: undefined
      }
      staff_society_roster: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          full_name: string
          joined_round_key: string
          phone: string
          user_id: string
        }[]
      }
      staff_spa_assignment_options: {
        Args: { p_date: string; p_service_id: string; p_time: string }
        Returns: {
          approved: boolean
          availability_id: string
          available: boolean
          day_minutes: number
          full_name: string
          room_id: string
          therapist_id: string
        }[]
      }
      staff_spa_booking_setup: { Args: { p_ids: string[] }; Returns: Json }
      staff_spa_guest_waiver: {
        Args: { p_appointment_id: string }
        Returns: {
          waiver_agreement_id: string
          waiver_name: string
          waiver_signed_at: string
        }[]
      }
      staff_spa_holds_at_risk: {
        Args: Record<PropertyKey, never>
        Returns: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          client_name: string
          email: string
          first_name: string
          has_account: boolean
          intake_kind: string
          is_member: boolean
          needs_card: boolean
          needs_intake: boolean
          needs_waiver: boolean
          phone: string
          provider: string
          service_category: string
          service_name: string
          setup_nudges: Json
          status: string
          user_id: string
        }[]
      }
      staff_spa_request_existing_bookings: {
        Args: Record<PropertyKey, never>
        Returns: {
          appointment_date: string
          appointment_id: string
          appointment_time: string
          request_id: string
          service_name: string
        }[]
      }
      staff_support_reply_times: {
        Args: { p_conversation_ids: string[] }
        Returns: {
          conversation_id: string
          sent_at: string
        }[]
      }
      staff_update_event_intake_settings: {
        Args: {
          _closes_at: string
          _event_id: string
          _max_images: number
          _max_links: number
        }
        Returns: undefined
      }
      submit_class_review: {
        Args: {
          _booking_id: string
          _class_type_id: string
          _rating: number
          _review_text: string
          _session_id: string
        }
        Returns: string
      }
      submit_class_review_for_booking: {
        Args: { _booking_id: string; _rating: number; _review_text?: string }
        Returns: string
      }
      submit_guest_feedback: {
        Args: { p_comment?: string; p_rating: number; p_token: string }
        Returns: Json
      }
      submit_higher_self_society_interest: {
        Args: {
          _book_reason: string
          _book_suggestion: string
          _guest_name: string
          _guest_requested: boolean
          _preferred_rhythm: string
          _themes: string[]
        }
        Returns: Json
      }
      submit_public_spa_review: {
        Args: {
          _display_name: string
          _email: string
          _honeypot?: string
          _rating: number
          _review_text: string
          _service_id: string
          _therapist_id: string
        }
        Returns: Json
      }
      submit_spa_review_via_token: {
        Args: {
          _display_name?: string
          _rating: number
          _review_text?: string
          _token: string
        }
        Returns: Json
      }
      team_person_name: {
        Args: { _member_id: string; _typed_name: string; _user_id: string }
        Returns: string
      }
      track_payment_method_update: {
        Args: {
          p_card_brand?: string
          p_card_exp_month?: number
          p_card_exp_year?: number
          p_card_last4?: string
          p_event_type: string
          p_is_default?: boolean
          p_member_id: string
          p_payment_method_id: string
        }
        Returns: string
      }
      unschedule_body_roller_send: { Args: { _id: string }; Returns: undefined }
      unschedule_sms_campaign: { Args: { _id: string }; Returns: undefined }
      update_spa_appointment_admin: {
        Args: {
          p_appointment_date: string
          p_appointment_id: string
          p_appointment_time: string
          p_cleanup_minutes: number
          p_duration_minutes: number
          p_member_price: number
          p_override_conflict?: boolean
          p_room_id: string
          p_service_category: string
          p_service_id: string
          p_service_name: string
          p_service_price: number
          p_staff_id: string
          p_staff_notes: string
        }
        Returns: Json
      }
      update_subscription_status_with_history: {
        Args: {
          p_change_reason?: string
          p_changed_by?: string
          p_member_id: string
          p_new_status: string
          p_stripe_event_id?: string
        }
        Returns: boolean
      }
      validate_gift_card_code: { Args: { p_code: string }; Returns: Json }
      validate_manager_refund_code: {
        Args: { _code: string }
        Returns: boolean
      }
      verify_kiosk_pin: { Args: { p_pin: string }; Returns: boolean }
    }
    Enums: {
      amenity_type:
        | "sauna"
        | "salt_room"
        | "cold_plunge"
        | "steam_room"
        | "zero_body_cryo"
        | "red_light_therapy"
      app_role:
        | "super_admin"
        | "admin"
        | "manager"
        | "front_desk"
        | "spa_staff"
        | "class_instructor"
        | "cafe_staff"
        | "childcare_staff"
      booking_status: "confirmed" | "cancelled" | "no_show" | "completed"
      channel_type: "general" | "department" | "direct"
      class_category:
        | "pilates_cycling"
        | "other"
        | "reformer"
        | "cycling"
        | "aerobics"
      conversation_status: "open" | "in_progress" | "resolved" | "closed"
      credit_type: "class" | "red_light" | "dry_cryo" | "guest_pass" | "ozone"
      enrollment_status: "active" | "completed" | "cancelled" | "paused"
      instructor_pay_type: "per_class" | "hourly" | "mixed"
      marketing_source:
        | "import"
        | "guest_pass"
        | "application"
        | "member"
        | "manual"
      message_sender_type: "member" | "staff"
      mothers_day_voucher_status:
        | "pending"
        | "active"
        | "redeemed"
        | "expired"
        | "refunded"
      note_visibility: "all_staff" | "specific_roles" | "specific_users"
      pass_status: "active" | "expired" | "exhausted"
      pt_appointment_status:
        | "scheduled"
        | "completed"
        | "cancelled"
        | "late_cancel"
        | "no_show"
      pt_format: "one_on_one" | "reformer_one_on_one" | "semi_private"
      pt_pass_status:
        | "active"
        | "exhausted"
        | "expired"
        | "refunded"
        | "cancelled"
      sequence_channel: "email" | "sms" | "both"
      sequence_trigger:
        | "guest_visit"
        | "membership_activated"
        | "dormant_14d"
        | "dormant_30d"
        | "membership_anniversary"
        | "post_class"
        | "churn_risk"
        | "manual"
      sms_status:
        | "queued"
        | "sent"
        | "failed"
        | "delivered"
        | "undelivered"
        | "received"
        | "blocked_no_consent"
      staff_shift_status: "scheduled" | "pto" | "cancelled" | "swapped"
      staff_time_off_status: "pending" | "approved" | "denied"
      task_priority: "low" | "medium" | "high" | "urgent"
      task_status: "todo" | "in_progress" | "done"
      waitlist_status:
        | "waiting"
        | "notified"
        | "claimed"
        | "expired"
        | "cancelled"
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
      amenity_type: [
        "sauna",
        "salt_room",
        "cold_plunge",
        "steam_room",
        "zero_body_cryo",
        "red_light_therapy",
      ],
      app_role: [
        "super_admin",
        "admin",
        "manager",
        "front_desk",
        "spa_staff",
        "class_instructor",
        "cafe_staff",
        "childcare_staff",
      ],
      booking_status: ["confirmed", "cancelled", "no_show", "completed"],
      channel_type: ["general", "department", "direct"],
      class_category: [
        "pilates_cycling",
        "other",
        "reformer",
        "cycling",
        "aerobics",
      ],
      conversation_status: ["open", "in_progress", "resolved", "closed"],
      credit_type: ["class", "red_light", "dry_cryo", "guest_pass", "ozone"],
      enrollment_status: ["active", "completed", "cancelled", "paused"],
      instructor_pay_type: ["per_class", "hourly", "mixed"],
      marketing_source: [
        "import",
        "guest_pass",
        "application",
        "member",
        "manual",
      ],
      message_sender_type: ["member", "staff"],
      mothers_day_voucher_status: [
        "pending",
        "active",
        "redeemed",
        "expired",
        "refunded",
      ],
      note_visibility: ["all_staff", "specific_roles", "specific_users"],
      pass_status: ["active", "expired", "exhausted"],
      pt_appointment_status: [
        "scheduled",
        "completed",
        "cancelled",
        "late_cancel",
        "no_show",
      ],
      pt_format: ["one_on_one", "reformer_one_on_one", "semi_private"],
      pt_pass_status: [
        "active",
        "exhausted",
        "expired",
        "refunded",
        "cancelled",
      ],
      sequence_channel: ["email", "sms", "both"],
      sequence_trigger: [
        "guest_visit",
        "membership_activated",
        "dormant_14d",
        "dormant_30d",
        "membership_anniversary",
        "post_class",
        "churn_risk",
        "manual",
      ],
      sms_status: [
        "queued",
        "sent",
        "failed",
        "delivered",
        "undelivered",
        "received",
        "blocked_no_consent",
      ],
      staff_shift_status: ["scheduled", "pto", "cancelled", "swapped"],
      staff_time_off_status: ["pending", "approved", "denied"],
      task_priority: ["low", "medium", "high", "urgent"],
      task_status: ["todo", "in_progress", "done"],
      waitlist_status: [
        "waiting",
        "notified",
        "claimed",
        "expired",
        "cancelled",
      ],
    },
  },
} as const
