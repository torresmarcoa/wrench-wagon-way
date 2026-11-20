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
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          new_data: Json | null
          old_data: Json | null
          reason: string | null
          record_id: string | null
          table_name: string
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          reason?: string | null
          record_id?: string | null
          table_name: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          new_data?: Json | null
          old_data?: Json | null
          reason?: string | null
          record_id?: string | null
          table_name?: string
          target_user_id?: string | null
        }
        Relationships: []
      }
      certificates: {
        Row: {
          certificate_number: string
          created_at: string
          expires_at: string | null
          id: string
          mutualidad_id: string
          status: Database["public"]["Enums"]["cert_status"]
          user_id: string
        }
        Insert: {
          certificate_number: string
          created_at?: string
          expires_at?: string | null
          id?: string
          mutualidad_id: string
          status?: Database["public"]["Enums"]["cert_status"]
          user_id: string
        }
        Update: {
          certificate_number?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          mutualidad_id?: string
          status?: Database["public"]["Enums"]["cert_status"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_mutualidad_id_fkey"
            columns: ["mutualidad_id"]
            isOneToOne: false
            referencedRelation: "mutualidades"
            referencedColumns: ["id"]
          },
        ]
      }
      coverage_zones: {
        Row: {
          active: boolean
          created_at: string
          geometry: Json
          id: string
          name: string
          notes: string | null
          priority: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          geometry?: Json
          id?: string
          name: string
          notes?: string | null
          priority?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          geometry?: Json
          id?: string
          name?: string
          notes?: string | null
          priority?: number
          updated_at?: string
        }
        Relationships: []
      }
      discount_rules: {
        Row: {
          active: boolean
          applies_to: string
          client_type: Database["public"]["Enums"]["client_type"] | null
          created_at: string
          discount_pct: number
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          applies_to: string
          client_type?: Database["public"]["Enums"]["client_type"] | null
          created_at?: string
          discount_pct?: number
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          applies_to?: string
          client_type?: Database["public"]["Enums"]["client_type"] | null
          created_at?: string
          discount_pct?: number
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      evidence: {
        Row: {
          created_at: string
          duration_seconds: number | null
          id: string
          kind: string
          mime_type: string | null
          request_id: string | null
          storage_path: string
          user_id: string
        }
        Insert: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          kind: string
          mime_type?: string | null
          request_id?: string | null
          storage_path: string
          user_id: string
        }
        Update: {
          created_at?: string
          duration_seconds?: number | null
          id?: string
          kind?: string
          mime_type?: string | null
          request_id?: string | null
          storage_path?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "evidence_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      family_accounts: {
        Row: {
          created_at: string
          id: string
          member_email: string | null
          member_id: string | null
          member_name: string | null
          owner_id: string
          relation: string | null
          remote_assistance: boolean
        }
        Insert: {
          created_at?: string
          id?: string
          member_email?: string | null
          member_id?: string | null
          member_name?: string | null
          owner_id: string
          relation?: string | null
          remote_assistance?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          member_email?: string | null
          member_id?: string | null
          member_name?: string | null
          owner_id?: string
          relation?: string | null
          remote_assistance?: boolean
        }
        Relationships: []
      }
      incidents: {
        Row: {
          assigned_to: string | null
          created_at: string
          description: string | null
          id: string
          kind: string
          metadata: Json | null
          request_id: string | null
          resolved_at: string | null
          severity: string
          status: string
          title: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          assigned_to?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          metadata?: Json | null
          request_id?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          description?: string | null
          id?: string
          kind?: string
          metadata?: Json | null
          request_id?: string | null
          resolved_at?: string | null
          severity?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      loyalty_accounts: {
        Row: {
          created_at: string
          lifetime_points: number
          points_balance: number
          tier: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          lifetime_points?: number
          points_balance?: number
          tier?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          lifetime_points?: number
          points_balance?: number
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      loyalty_redemptions: {
        Row: {
          created_at: string
          fulfilled_at: string | null
          id: string
          points_spent: number
          reward_id: string
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          points_spent: number
          reward_id: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          points_spent?: number
          reward_id?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      loyalty_rewards: {
        Row: {
          active: boolean
          cost_points: number
          created_at: string
          description: string | null
          icon: string | null
          id: string
          key: string
          title: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          cost_points: number
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          key: string
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          cost_points?: number
          created_at?: string
          description?: string | null
          icon?: string | null
          id?: string
          key?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      loyalty_transactions: {
        Row: {
          created_at: string
          delta: number
          description: string | null
          id: string
          kind: string
          request_id: string | null
          reward_id: string | null
          source: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          description?: string | null
          id?: string
          kind: string
          request_id?: string | null
          reward_id?: string | null
          source?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          description?: string | null
          id?: string
          kind?: string
          request_id?: string | null
          reward_id?: string | null
          source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      membership_credits: {
        Row: {
          created_at: string
          credits_total: number
          credits_used: number
          id: string
          membership_id: string
          period_end: string
          period_start: string
          request_ids: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          credits_total?: number
          credits_used?: number
          id?: string
          membership_id: string
          period_end: string
          period_start: string
          request_ids?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits_total?: number
          credits_used?: number
          id?: string
          membership_id?: string
          period_end?: string
          period_start?: string
          request_ids?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_credits_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "memberships"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_plans: {
        Row: {
          active: boolean
          audience: string
          benefits: Json
          billing_cycle: string
          created_at: string
          currency: string
          description: string | null
          id: string
          included_services_per_month: number
          key: string
          name: string
          price_cents: number
          provider_commission_pct: number | null
          stripe_price_id: string | null
          stripe_product_id: string | null
          tier: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          audience?: string
          benefits?: Json
          billing_cycle?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          included_services_per_month?: number
          key: string
          name: string
          price_cents: number
          provider_commission_pct?: number | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          tier?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          audience?: string
          benefits?: Json
          billing_cycle?: string
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          included_services_per_month?: number
          key?: string
          name?: string
          price_cents?: number
          provider_commission_pct?: number | null
          stripe_price_id?: string | null
          stripe_product_id?: string | null
          tier?: number
          updated_at?: string
        }
        Relationships: []
      }
      memberships: {
        Row: {
          cancel_at_period_end: boolean
          cancelled_at: string | null
          complimentary: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          granted_by: string | null
          id: string
          notes: string | null
          plan_id: string
          price_id: string | null
          started_at: string
          status: string
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          plan_id: string
          price_id?: string | null
          started_at?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          cancel_at_period_end?: boolean
          cancelled_at?: string | null
          complimentary?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          granted_by?: string | null
          id?: string
          notes?: string | null
          plan_id?: string
          price_id?: string | null
          started_at?: string
          status?: string
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      mutualidades: {
        Row: {
          active: boolean
          billing_cycle: string
          contact_email: string | null
          created_at: string
          id: string
          name: string
        }
        Insert: {
          active?: boolean
          billing_cycle?: string
          contact_email?: string | null
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          billing_cycle?: string
          contact_email?: string | null
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          read_at: string | null
          request_id: string | null
          title: string
          type: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          request_id?: string | null
          title: string
          type: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          request_id?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_methods: {
        Row: {
          brand: string | null
          created_at: string
          environment: string
          exp_month: number | null
          exp_year: number | null
          id: string
          is_default: boolean
          last4: string | null
          stripe_customer_id: string
          stripe_payment_method_id: string
          user_id: string
        }
        Insert: {
          brand?: string | null
          created_at?: string
          environment?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          stripe_customer_id: string
          stripe_payment_method_id: string
          user_id: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          environment?: string
          exp_month?: number | null
          exp_year?: number | null
          id?: string
          is_default?: boolean
          last4?: string | null
          stripe_customer_id?: string
          stripe_payment_method_id?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_stages: {
        Row: {
          amount_cents: number
          captured_at: string | null
          created_at: string
          failure_reason: string | null
          id: string
          payment_id: string
          stage_label: string
          stage_number: number
          status: string
          stripe_payment_intent_id: string | null
          trigger_event: string | null
          updated_at: string
        }
        Insert: {
          amount_cents: number
          captured_at?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          payment_id: string
          stage_label: string
          stage_number: number
          status?: string
          stripe_payment_intent_id?: string | null
          trigger_event?: string | null
          updated_at?: string
        }
        Update: {
          amount_cents?: number
          captured_at?: string | null
          created_at?: string
          failure_reason?: string | null
          id?: string
          payment_id?: string
          stage_label?: string
          stage_number?: number
          status?: string
          stripe_payment_intent_id?: string | null
          trigger_event?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_stages_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          client_id: string
          client_type: Database["public"]["Enums"]["client_type"]
          commission_cents: number
          commission_pct: number
          created_at: string
          currency: string
          discount_cents: number
          environment: string
          id: string
          metadata: Json | null
          provider_id: string | null
          request_id: string | null
          service_key: string
          status: string
          stripe_customer_id: string | null
          total_amount_cents: number
          updated_at: string
        }
        Insert: {
          client_id: string
          client_type: Database["public"]["Enums"]["client_type"]
          commission_cents?: number
          commission_pct?: number
          created_at?: string
          currency?: string
          discount_cents?: number
          environment?: string
          id?: string
          metadata?: Json | null
          provider_id?: string | null
          request_id?: string | null
          service_key: string
          status?: string
          stripe_customer_id?: string | null
          total_amount_cents: number
          updated_at?: string
        }
        Update: {
          client_id?: string
          client_type?: Database["public"]["Enums"]["client_type"]
          commission_cents?: number
          commission_pct?: number
          created_at?: string
          currency?: string
          discount_cents?: number
          environment?: string
          id?: string
          metadata?: Json | null
          provider_id?: string | null
          request_id?: string | null
          service_key?: string
          status?: string
          stripe_customer_id?: string | null
          total_amount_cents?: number
          updated_at?: string
        }
        Relationships: []
      }
      policies: {
        Row: {
          amount_cents: number
          circulation_card_path: string | null
          created_at: string
          ends_at: string
          holder_address: string | null
          holder_email: string
          holder_name: string
          holder_phone: string | null
          id: string
          ine_back_path: string | null
          ine_front_path: string | null
          plan_type: string
          policy_number: string
          starts_at: string
          status: string
          updated_at: string
          user_id: string
          vehicle_type: string
        }
        Insert: {
          amount_cents: number
          circulation_card_path?: string | null
          created_at?: string
          ends_at: string
          holder_address?: string | null
          holder_email: string
          holder_name: string
          holder_phone?: string | null
          id?: string
          ine_back_path?: string | null
          ine_front_path?: string | null
          plan_type: string
          policy_number: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id: string
          vehicle_type: string
        }
        Update: {
          amount_cents?: number
          circulation_card_path?: string | null
          created_at?: string
          ends_at?: string
          holder_address?: string | null
          holder_email?: string
          holder_name?: string
          holder_phone?: string | null
          id?: string
          ine_back_path?: string | null
          ine_front_path?: string | null
          plan_type?: string
          policy_number?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id?: string
          vehicle_type?: string
        }
        Relationships: []
      }
      pricing_config: {
        Row: {
          active: boolean
          base_price_cents: number
          created_at: string
          currency: string
          description: string | null
          id: string
          service_key: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          base_price_cents: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          service_key: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          base_price_cents?: number
          created_at?: string
          currency?: string
          description?: string | null
          id?: string
          service_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          client_type: Database["public"]["Enums"]["client_type"]
          created_at: string
          full_name: string | null
          id: string
          ine_url: string | null
          phone: string | null
          stripe_customer_id: string | null
          updated_at: string
        }
        Insert: {
          client_type?: Database["public"]["Enums"]["client_type"]
          created_at?: string
          full_name?: string | null
          id: string
          ine_url?: string | null
          phone?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
        }
        Update: {
          client_type?: Database["public"]["Enums"]["client_type"]
          created_at?: string
          full_name?: string | null
          id?: string
          ine_url?: string | null
          phone?: string | null
          stripe_customer_id?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      provider_commissions: {
        Row: {
          commission_pct: number
          created_at: string
          created_by: string | null
          effective_from: string
          id: string
          note: string | null
          provider_id: string
        }
        Insert: {
          commission_pct: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          note?: string | null
          provider_id: string
        }
        Update: {
          commission_pct?: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          id?: string
          note?: string | null
          provider_id?: string
        }
        Relationships: []
      }
      provider_payouts: {
        Row: {
          commission_cents: number
          created_at: string
          currency: string
          gross_cents: number
          id: string
          net_cents: number
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_method: string | null
          period_end: string
          period_start: string
          provider_id: string
          reference: string | null
          status: string
          updated_at: string
        }
        Insert: {
          commission_cents?: number
          created_at?: string
          currency?: string
          gross_cents?: number
          id?: string
          net_cents?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_method?: string | null
          period_end: string
          period_start: string
          provider_id: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          commission_cents?: number
          created_at?: string
          currency?: string
          gross_cents?: number
          id?: string
          net_cents?: number
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_method?: string | null
          period_end?: string
          period_start?: string
          provider_id?: string
          reference?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      provider_services: {
        Row: {
          active: boolean
          created_at: string
          id: string
          provider_id: string
          service_type: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          provider_id: string
          service_type: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          provider_id?: string
          service_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      providers: {
        Row: {
          base_fee: number | null
          business_name: string
          commission_pct: number
          coverage_radius_km: number
          created_at: string
          current_lat: number | null
          current_lng: number | null
          id: string
          ine_url: string | null
          is_online: boolean
          last_location_at: string | null
          license_url: string | null
          operational_state: string
          per_km_fee: number | null
          rating: number | null
          status: Database["public"]["Enums"]["provider_status"]
          total_jobs: number
          type: Database["public"]["Enums"]["provider_type"]
          updated_at: string
          user_id: string
        }
        Insert: {
          base_fee?: number | null
          business_name: string
          commission_pct?: number
          coverage_radius_km?: number
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          ine_url?: string | null
          is_online?: boolean
          last_location_at?: string | null
          license_url?: string | null
          operational_state?: string
          per_km_fee?: number | null
          rating?: number | null
          status?: Database["public"]["Enums"]["provider_status"]
          total_jobs?: number
          type: Database["public"]["Enums"]["provider_type"]
          updated_at?: string
          user_id: string
        }
        Update: {
          base_fee?: number | null
          business_name?: string
          commission_pct?: number
          coverage_radius_km?: number
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          id?: string
          ine_url?: string | null
          is_online?: boolean
          last_location_at?: string | null
          license_url?: string | null
          operational_state?: string
          per_km_fee?: number | null
          rating?: number | null
          status?: Database["public"]["Enums"]["provider_status"]
          total_jobs?: number
          type?: Database["public"]["Enums"]["provider_type"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          client_id: string
          comment: string | null
          created_at: string
          direction: string
          id: string
          provider_id: string
          request_id: string
          stars: number
        }
        Insert: {
          client_id: string
          comment?: string | null
          created_at?: string
          direction?: string
          id?: string
          provider_id: string
          request_id: string
          stars: number
        }
        Update: {
          client_id?: string
          comment?: string | null
          created_at?: string
          direction?: string
          id?: string
          provider_id?: string
          request_id?: string
          stars?: number
        }
        Relationships: [
          {
            foreignKeyName: "ratings_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: true
            referencedRelation: "service_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      service_requests: {
        Row: {
          accepted_at: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          certificate_id: string | null
          client_id: string
          completed_at: string | null
          created_at: string
          destination_address: string | null
          destination_lat: number | null
          destination_lng: number | null
          estimated_distance_km: number | null
          final_price: number | null
          id: string
          notes: string | null
          origin_address: string | null
          origin_lat: number
          origin_lng: number
          payment_id: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          provider_id: string | null
          quoted_price: number | null
          service_type: Database["public"]["Enums"]["provider_type"]
          status: Database["public"]["Enums"]["request_status"]
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          certificate_id?: string | null
          client_id: string
          completed_at?: string | null
          created_at?: string
          destination_address?: string | null
          destination_lat?: number | null
          destination_lng?: number | null
          estimated_distance_km?: number | null
          final_price?: number | null
          id?: string
          notes?: string | null
          origin_address?: string | null
          origin_lat: number
          origin_lng: number
          payment_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          provider_id?: string | null
          quoted_price?: number | null
          service_type: Database["public"]["Enums"]["provider_type"]
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          certificate_id?: string | null
          client_id?: string
          completed_at?: string | null
          created_at?: string
          destination_address?: string | null
          destination_lat?: number | null
          destination_lng?: number | null
          estimated_distance_km?: number | null
          final_price?: number | null
          id?: string
          notes?: string | null
          origin_address?: string | null
          origin_lat?: number
          origin_lng?: number
          payment_id?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          provider_id?: string | null
          quoted_price?: number | null
          service_type?: Database["public"]["Enums"]["provider_type"]
          status?: Database["public"]["Enums"]["request_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_requests_certificate_id_fkey"
            columns: ["certificate_id"]
            isOneToOne: false
            referencedRelation: "certificates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_payment_id_fkey"
            columns: ["payment_id"]
            isOneToOne: false
            referencedRelation: "payments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_requests_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
      }
      support_conversations: {
        Row: {
          client_id: string
          created_at: string
          id: string
          last_message_at: string
          status: Database["public"]["Enums"]["support_conv_status"]
          subject: string | null
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          id?: string
          last_message_at?: string
          status?: Database["public"]["Enums"]["support_conv_status"]
          subject?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          id?: string
          last_message_at?: string
          status?: Database["public"]["Enums"]["support_conv_status"]
          subject?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          attachment_type: string | null
          attachment_url: string | null
          body: string | null
          conversation_id: string
          created_at: string
          id: string
          read_by_agent_at: string | null
          read_by_client_at: string | null
          sender_id: string | null
          sender_role: Database["public"]["Enums"]["support_sender_role"]
        }
        Insert: {
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          conversation_id: string
          created_at?: string
          id?: string
          read_by_agent_at?: string | null
          read_by_client_at?: string | null
          sender_id?: string | null
          sender_role: Database["public"]["Enums"]["support_sender_role"]
        }
        Update: {
          attachment_type?: string | null
          attachment_url?: string | null
          body?: string | null
          conversation_id?: string
          created_at?: string
          id?: string
          read_by_agent_at?: string | null
          read_by_client_at?: string | null
          sender_id?: string | null
          sender_role?: Database["public"]["Enums"]["support_sender_role"]
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          brand: string
          created_at: string
          id: string
          is_primary: boolean
          model: string
          plates: string
          updated_at: string
          user_id: string
          year: number | null
        }
        Insert: {
          brand: string
          created_at?: string
          id?: string
          is_primary?: boolean
          model: string
          plates: string
          updated_at?: string
          user_id: string
          year?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          model?: string
          plates?: string
          updated_at?: string
          user_id?: string
          year?: number | null
        }
        Relationships: []
      }
      webhook_events: {
        Row: {
          created_at: string
          environment: string
          error_message: string | null
          event_type: string
          id: string
          payload: Json
          payment_id: string | null
          result: string
          stripe_event_id: string
        }
        Insert: {
          created_at?: string
          environment?: string
          error_message?: string | null
          event_type: string
          id?: string
          payload?: Json
          payment_id?: string | null
          result?: string
          stripe_event_id: string
        }
        Update: {
          created_at?: string
          environment?: string
          error_message?: string | null
          event_type?: string
          id?: string
          payload?: Json
          payment_id?: string | null
          result?: string
          stripe_event_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      compute_loyalty_tier: { Args: { _points: number }; Returns: string }
      find_user_id_by_email: { Args: { _email: string }; Returns: string }
      get_request_client_info: {
        Args: { _request_id: string }
        Returns: {
          client_id: string
          full_name: string
          ine_url: string
          phone: string
        }[]
      }
      has_active_membership: {
        Args: { _env?: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "cliente"
        | "proveedor"
        | "admin"
        | "agente"
        | "super_admin"
        | "operator"
        | "support"
        | "finance"
        | "provider_manager"
      cert_status: "active" | "suspended" | "cancelled"
      client_type: "persona_fisica" | "persona_moral"
      payment_method: "card" | "mutualidad"
      provider_status: "pending" | "approved" | "suspended" | "rejected"
      provider_type:
        | "librador"
        | "grua"
        | "ambulancia"
        | "mecanico"
        | "taller"
        | "combustible"
        | "bateria"
        | "cerrajeria"
        | "funeraria"
      request_status:
        | "pending"
        | "matched"
        | "accepted"
        | "enroute"
        | "arrived"
        | "in_progress"
        | "completed"
        | "cancelled"
      support_conv_status: "open" | "closed"
      support_sender_role: "client" | "agent" | "system"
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
      app_role: [
        "cliente",
        "proveedor",
        "admin",
        "agente",
        "super_admin",
        "operator",
        "support",
        "finance",
        "provider_manager",
      ],
      cert_status: ["active", "suspended", "cancelled"],
      client_type: ["persona_fisica", "persona_moral"],
      payment_method: ["card", "mutualidad"],
      provider_status: ["pending", "approved", "suspended", "rejected"],
      provider_type: [
        "librador",
        "grua",
        "ambulancia",
        "mecanico",
        "taller",
        "combustible",
        "bateria",
        "cerrajeria",
        "funeraria",
      ],
      request_status: [
        "pending",
        "matched",
        "accepted",
        "enroute",
        "arrived",
        "in_progress",
        "completed",
        "cancelled",
      ],
      support_conv_status: ["open", "closed"],
      support_sender_role: ["client", "agent", "system"],
    },
  },
} as const
