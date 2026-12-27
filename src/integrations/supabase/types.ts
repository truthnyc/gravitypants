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
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      admin_audit_log: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          id: string
          reason: string | null
          target: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          id?: string
          reason?: string | null
          target?: string | null
          workspace_id?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          id?: string
          reason?: string | null
          target?: string | null
          workspace_id?: string | null
        }
        Relationships: []
      }
      admin_report_prefs: {
        Row: {
          updated_at: string
          user_id: string
          weekly_email: boolean
        }
        ComputedFields: never
        Insert: {
          updated_at?: string
          user_id: string
          weekly_email?: boolean
        }
        Update: {
          updated_at?: string
          user_id?: string
          weekly_email?: boolean
        }
        Relationships: []
      }
      assets: {
        Row: {
          created_at: string
          created_by: string | null
          height: number | null
          id: string
          kind: string
          name: string | null
          url: string
          width: number | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          kind?: string
          name?: string | null
          url: string
          width?: number | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          height?: number | null
          id?: string
          kind?: string
          name?: string | null
          url?: string
          width?: number | null
          workspace_id?: string
        }
        Relationships: []
      }
      blog_drafts: {
        Row: {
          doc: NonNullable<Json>
          id: string
          review_notes: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          doc: NonNullable<Json>
          id?: string
          review_notes?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          doc?: NonNullable<Json>
          id?: string
          review_notes?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_drafts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      blog_publications: {
        Row: {
          doc: NonNullable<Json>
          id: string
          published_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          doc: NonNullable<Json>
          id: string
          published_at?: string
          workspace_id?: string | null
        }
        Update: {
          doc?: NonNullable<Json>
          id?: string
          published_at?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "blog_publications_id_fkey"
            columns: ["id"]
            isOneToOne: true
            referencedRelation: "blog_drafts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "blog_publications_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_catalog: {
        Row: {
          availability: string
          brand_id: string
          currency: string
          external_id: string
          id: string
          image_url: string | null
          name: string
          price: number | null
          source_id: string
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          availability?: string
          brand_id: string
          currency?: string
          external_id: string
          id?: string
          image_url?: string | null
          name: string
          price?: number | null
          source_id: string
          updated_at?: string
          url: string
        }
        Update: {
          availability?: string
          brand_id?: string
          currency?: string
          external_id?: string
          id?: string
          image_url?: string | null
          name?: string
          price?: number | null
          source_id?: string
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_catalog_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_catalog_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "brand_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_kit: {
        Row: {
          body_font: string | null
          brief: Json | null
          colors: string[]
          created_at: string
          custom_fonts: NonNullable<Json>
          default_logo_positions: NonNullable<Json>
          end_card: NonNullable<Json>
          headline_font: string | null
          id: string
          logo_size_pct: number
          logos: NonNullable<Json>
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          body_font?: string | null
          brief?: Json | null
          colors?: string[]
          created_at?: string
          custom_fonts?: NonNullable<Json>
          default_logo_positions?: NonNullable<Json>
          end_card?: NonNullable<Json>
          headline_font?: string | null
          id?: string
          logo_size_pct?: number
          logos?: NonNullable<Json>
          updated_at?: string
          workspace_id: string
        }
        Update: {
          body_font?: string | null
          brief?: Json | null
          colors?: string[]
          created_at?: string
          custom_fonts?: NonNullable<Json>
          default_logo_positions?: NonNullable<Json>
          end_card?: NonNullable<Json>
          headline_font?: string | null
          id?: string
          logo_size_pct?: number
          logos?: NonNullable<Json>
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      brand_kits: {
        Row: {
          brief: Json | null
          colors: string[]
          created_at: string
          created_by: string | null
          headline_font: string | null
          id: string
          is_default: boolean
          logo_dark_url: string | null
          logo_url: string | null
          name: string
          style: Json | null
          subline_font: string | null
          updated_at: string
          voice: Json | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          brief?: Json | null
          colors?: string[]
          created_at?: string
          created_by?: string | null
          headline_font?: string | null
          id?: string
          is_default?: boolean
          logo_dark_url?: string | null
          logo_url?: string | null
          name?: string
          style?: Json | null
          subline_font?: string | null
          updated_at?: string
          voice?: Json | null
          workspace_id: string
        }
        Update: {
          brief?: Json | null
          colors?: string[]
          created_at?: string
          created_by?: string | null
          headline_font?: string | null
          id?: string
          is_default?: boolean
          logo_dark_url?: string | null
          logo_url?: string | null
          name?: string
          style?: Json | null
          subline_font?: string | null
          updated_at?: string
          voice?: Json | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_kits_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_moods: {
        Row: {
          brand_id: string
          created_at: string
          mood_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          mood_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          mood_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_moods_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_moods_mood_id_fkey"
            columns: ["mood_id"]
            isOneToOne: false
            referencedRelation: "moods"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_outreach: {
        Row: {
          angle: string
          applied_at: string | null
          approved_at: string | null
          brand: string
          brand_description: string | null
          brand_slug: string | null
          click_count: number
          clicked_at: string | null
          contact: string
          created_at: string
          created_by: string
          draft_dm: string | null
          draft_email: string | null
          draft_subject: string | null
          follow_up_sent_at: string | null
          gmail_thread_id: string | null
          id: string
          invite_token: string | null
          known_contact: boolean
          link_clicked_at: string | null
          notes: string
          offer: string
          open_count: number
          opened_at: string | null
          preview_path: string | null
          preview_project_id: string | null
          replied_at: string | null
          replies_checked_at: string | null
          rfc_message_id: string | null
          rights_confirmed_at: string | null
          rights_confirmed_email: string | null
          rights_wording_version: string | null
          sent_at: string | null
          sent_cc: string[]
          sent_subject: string | null
          sent_to: string | null
          status: string
          summary: string
          updated_at: string
          website: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          angle?: string
          applied_at?: string | null
          approved_at?: string | null
          brand: string
          brand_description?: string | null
          brand_slug?: string | null
          click_count?: number
          clicked_at?: string | null
          contact?: string
          created_at?: string
          created_by: string
          draft_dm?: string | null
          draft_email?: string | null
          draft_subject?: string | null
          follow_up_sent_at?: string | null
          gmail_thread_id?: string | null
          id?: string
          invite_token?: string | null
          known_contact?: boolean
          link_clicked_at?: string | null
          notes?: string
          offer?: string
          open_count?: number
          opened_at?: string | null
          preview_path?: string | null
          preview_project_id?: string | null
          replied_at?: string | null
          replies_checked_at?: string | null
          rfc_message_id?: string | null
          rights_confirmed_at?: string | null
          rights_confirmed_email?: string | null
          rights_wording_version?: string | null
          sent_at?: string | null
          sent_cc?: string[]
          sent_subject?: string | null
          sent_to?: string | null
          status?: string
          summary?: string
          updated_at?: string
          website: string
          workspace_id?: string | null
        }
        Update: {
          angle?: string
          applied_at?: string | null
          approved_at?: string | null
          brand?: string
          brand_description?: string | null
          brand_slug?: string | null
          click_count?: number
          clicked_at?: string | null
          contact?: string
          created_at?: string
          created_by?: string
          draft_dm?: string | null
          draft_email?: string | null
          draft_subject?: string | null
          follow_up_sent_at?: string | null
          gmail_thread_id?: string | null
          id?: string
          invite_token?: string | null
          known_contact?: boolean
          link_clicked_at?: string | null
          notes?: string
          offer?: string
          open_count?: number
          opened_at?: string | null
          preview_path?: string | null
          preview_project_id?: string | null
          replied_at?: string | null
          replies_checked_at?: string | null
          rfc_message_id?: string | null
          rights_confirmed_at?: string | null
          rights_confirmed_email?: string | null
          rights_wording_version?: string | null
          sent_at?: string | null
          sent_cc?: string[]
          sent_subject?: string | null
          sent_to?: string | null
          status?: string
          summary?: string
          updated_at?: string
          website?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "brand_outreach_preview_project_id_fkey"
            columns: ["preview_project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_reel_claims: {
        Row: {
          brand: string
          created_at: string
          file_path: string
          format: string | null
          id: string
          outreach_id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          created_at?: string
          file_path: string
          format?: string | null
          id?: string
          outreach_id: string
          user_id: string
          workspace_id: string
        }
        Update: {
          brand?: string
          created_at?: string
          file_path?: string
          format?: string | null
          id?: string
          outreach_id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_reel_claims_outreach_id_fkey"
            columns: ["outreach_id"]
            isOneToOne: true
            referencedRelation: "brand_outreach"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_reel_claims_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_request_limits: {
        Row: {
          attempts: number
          updated_at: string
          visitor_hash: string
          window_started_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          updated_at?: string
          visitor_hash: string
          window_started_at?: string
        }
        Update: {
          attempts?: number
          updated_at?: string
          visitor_hash?: string
          window_started_at?: string
        }
        Relationships: []
      }
      brand_requests: {
        Row: {
          admin_note: string | null
          brand: string
          category: string | null
          created_at: string
          created_brand_id: string | null
          description: string | null
          email: string
          id: string
          logo_url: string | null
          message: string | null
          moods: string[]
          name: string
          needs_info_at: string | null
          outreach_id: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          website: string | null
          website_key: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          brand: string
          category?: string | null
          created_at?: string
          created_brand_id?: string | null
          description?: string | null
          email: string
          id?: string
          logo_url?: string | null
          message?: string | null
          moods?: string[]
          name: string
          needs_info_at?: string | null
          outreach_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          website?: string | null
          website_key?: never
        }
        Update: {
          admin_note?: string | null
          brand?: string
          category?: string | null
          created_at?: string
          created_brand_id?: string | null
          description?: string | null
          email?: string
          id?: string
          logo_url?: string | null
          message?: string | null
          moods?: string[]
          name?: string
          needs_info_at?: string | null
          outreach_id?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          website?: string | null
          website_key?: never
        }
        Relationships: [
          {
            foreignKeyName: "brand_requests_created_brand_id_fkey"
            columns: ["created_brand_id"]
            isOneToOne: true
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "brand_requests_outreach_id_fkey"
            columns: ["outreach_id"]
            isOneToOne: false
            referencedRelation: "brand_outreach"
            referencedColumns: ["id"]
          },
        ]
      }
      brand_sources: {
        Row: {
          brand_id: string
          created_at: string
          feed_url: string
          id: string
          last_error: string | null
          last_synced_at: string | null
          product_count: number
          status: string
          type: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          feed_url: string
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          product_count?: number
          status?: string
          type?: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          feed_url?: string
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          product_count?: number
          status?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "brand_sources_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: true
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_monitor_connections: {
        Row: {
          account_name: string | null
          api_key_enc: string
          connected_at: string
          connected_by: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          api_key_enc: string
          connected_at?: string
          connected_by: string
          workspace_id: string
        }
        Update: {
          account_name?: string | null
          api_key_enc?: string
          connected_at?: string
          connected_by?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_monitor_connections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      campaign_monitor_drafts: {
        Row: {
          campaign_id: string | null
          client_id: string
          client_name: string
          connection_at: string
          created_at: string
          created_by: string
          expires_at: string
          file_name: string
          html: string
          id: string
          input: NonNullable<Json>
          list_id: string
          list_name: string
          project_id: string
          status: string
          token_hash: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id?: string | null
          client_id: string
          client_name: string
          connection_at: string
          created_at?: string
          created_by: string
          expires_at: string
          file_name: string
          html: string
          id?: string
          input: NonNullable<Json>
          list_id: string
          list_name: string
          project_id: string
          status?: string
          token_hash?: string | null
          workspace_id: string
        }
        Update: {
          campaign_id?: string | null
          client_id?: string
          client_name?: string
          connection_at?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          file_name?: string
          html?: string
          id?: string
          input?: NonNullable<Json>
          list_id?: string
          list_name?: string
          project_id?: string
          status?: string
          token_hash?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaign_monitor_drafts_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaign_monitor_drafts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          hint: string
          id: string
          intro_draft: string | null
          meta_description: string
          meta_description_draft: string | null
          name: string
          page_intro: string
          parent_id: string | null
          slug: string
          sort_order: number
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hint?: string
          id?: string
          intro_draft?: string | null
          meta_description?: string
          meta_description_draft?: string | null
          name: string
          page_intro?: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          visibility?: string
        }
        Update: {
          created_at?: string
          hint?: string
          id?: string
          intro_draft?: string | null
          meta_description?: string
          meta_description_draft?: string | null
          name?: string
          page_intro?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      category_backup: {
        Row: {
          backed_up_at: string
          category: string | null
          category_id: string | null
          entity: string
          entity_id: string
          extra: Json | null
          id: string
        }
        ComputedFields: never
        Insert: {
          backed_up_at?: string
          category?: string | null
          category_id?: string | null
          entity: string
          entity_id: string
          extra?: Json | null
          id?: string
        }
        Update: {
          backed_up_at?: string
          category?: string | null
          category_id?: string | null
          entity?: string
          entity_id?: string
          extra?: Json | null
          id?: string
        }
        Relationships: []
      }
      category_moods: {
        Row: {
          category: string
          category_id: string | null
          mood_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          category: string
          category_id?: string | null
          mood_id: string
          sort_order?: number
        }
        Update: {
          category?: string
          category_id?: string | null
          mood_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "category_moods_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "category_moods_mood_id_fkey"
            columns: ["mood_id"]
            isOneToOne: false
            referencedRelation: "moods"
            referencedColumns: ["id"]
          },
        ]
      }
      category_slug_aliases: {
        Row: {
          new_slug: string
          old_slug: string
        }
        ComputedFields: never
        Insert: {
          new_slug: string
          old_slug: string
        }
        Update: {
          new_slug?: string
          old_slug?: string
        }
        Relationships: []
      }
      claim_product_media: {
        Row: {
          claim_id: string
          error: string | null
          product_id: string
          product_title: string | null
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          claim_id: string
          error?: string | null
          product_id: string
          product_title?: string | null
          status: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          claim_id?: string
          error?: string | null
          product_id?: string
          product_title?: string | null
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "claim_product_media_claim_id_fkey"
            columns: ["claim_id"]
            isOneToOne: false
            referencedRelation: "brand_reel_claims"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "claim_product_media_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_brands: {
        Row: {
          affiliated: boolean
          category: string
          category_id: string | null
          created_at: string
          creative_brief: NonNullable<Json>
          default_tags: string[]
          description: string | null
          first_approved_at: string | null
          grace_emails_sent: number
          id: string
          is_editorial: boolean
          logo_url: string | null
          moods: string[]
          name: string
          plan_ended_at: string | null
          slug: string
          status: string
          subcategory_id: string | null
          updated_at: string
          website_url: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          affiliated?: boolean
          category?: string
          category_id?: string | null
          created_at?: string
          creative_brief?: NonNullable<Json>
          default_tags?: string[]
          description?: string | null
          first_approved_at?: string | null
          grace_emails_sent?: number
          id?: string
          is_editorial?: boolean
          logo_url?: string | null
          moods?: string[]
          name: string
          plan_ended_at?: string | null
          slug: string
          status?: string
          subcategory_id?: string | null
          updated_at?: string
          website_url?: string | null
          workspace_id: string
        }
        Update: {
          affiliated?: boolean
          category?: string
          category_id?: string | null
          created_at?: string
          creative_brief?: NonNullable<Json>
          default_tags?: string[]
          description?: string | null
          first_approved_at?: string | null
          grace_emails_sent?: number
          id?: string
          is_editorial?: boolean
          logo_url?: string | null
          moods?: string[]
          name?: string
          plan_ended_at?: string | null
          slug?: string
          status?: string
          subcategory_id?: string | null
          updated_at?: string
          website_url?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_brands_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_brands_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_brands_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_click_events: {
        Row: {
          brand_id: string
          created_at: string
          id: string
          reel_id: string | null
          reel_kind: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          id?: string
          reel_id?: string | null
          reel_kind?: string | null
          workspace_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          id?: string
          reel_id?: string | null
          reel_kind?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_click_events_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_favorites: {
        Row: {
          brand_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          brand_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_favorites_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_featured_reels: {
        Row: {
          created_at: string
          id: string
          kind: string
          position: number
          reel_id: string
          week_of: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          position?: number
          reel_id: string
          week_of?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          position?: number
          reel_id?: string
          week_of?: string | null
        }
        Relationships: []
      }
      directory_greeting_log: {
        Row: {
          action: string
          created_at: string
          greeting: string
          id: string
          rule: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          greeting: string
          id?: string
          rule: string
          session_id: string
        }
        Update: {
          action?: string
          created_at?: string
          greeting?: string
          id?: string
          rule?: string
          session_id?: string
        }
        Relationships: []
      }
      directory_likes: {
        Row: {
          created_at: string
          target_id: string
          target_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          target_id: string
          target_type: string
          user_id: string
        }
        Update: {
          created_at?: string
          target_id?: string
          target_type?: string
          user_id?: string
        }
        Relationships: []
      }
      directory_make_events: {
        Row: {
          created_at: string
          directory_reel_id: string | null
          id: string
          project_id: string | null
          template_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          directory_reel_id?: string | null
          id?: string
          project_id?: string | null
          template_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          directory_reel_id?: string | null
          id?: string
          project_id?: string | null
          template_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_make_events_directory_reel_id_fkey"
            columns: ["directory_reel_id"]
            isOneToOne: false
            referencedRelation: "directory_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_reel_favorites: {
        Row: {
          created_at: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reel_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_reel_favorites_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "directory_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_reel_views: {
        Row: {
          created_at: string
          id: string
          kind: string
          reel_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          kind: string
          reel_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          reel_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_reel_views_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_reels: {
        Row: {
          ad_id: string
          brand_id: string
          created_at: string
          description: string | null
          display_title: string | null
          formats: string[]
          hidden_at: string | null
          hidden_reason: string | null
          id: string
          in_showcase: boolean
          moods: string[]
          pending_note: string | null
          pending_status: string
          pending_submitted_at: string | null
          pending_video_url: string | null
          poster_url: string | null
          preview_url: string | null
          published_at: string | null
          review_note: string | null
          search_text: unknown
          showcase_at: string | null
          showcase_by: string | null
          showcase_order: number | null
          status: string
          tags: string[]
          template_id: string | null
          title: string | null
          updated_at: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          ad_id: string
          brand_id: string
          created_at?: string
          description?: string | null
          display_title?: string | null
          formats?: string[]
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: string
          in_showcase?: boolean
          moods?: string[]
          pending_note?: string | null
          pending_status?: string
          pending_submitted_at?: string | null
          pending_video_url?: string | null
          poster_url?: string | null
          preview_url?: string | null
          published_at?: string | null
          review_note?: string | null
          search_text?: unknown
          showcase_at?: string | null
          showcase_by?: string | null
          showcase_order?: number | null
          status?: string
          tags?: string[]
          template_id?: string | null
          title?: string | null
          updated_at?: string
          video_url?: string | null
        }
        Update: {
          ad_id?: string
          brand_id?: string
          created_at?: string
          description?: string | null
          display_title?: string | null
          formats?: string[]
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: string
          in_showcase?: boolean
          moods?: string[]
          pending_note?: string | null
          pending_status?: string
          pending_submitted_at?: string | null
          pending_video_url?: string | null
          poster_url?: string | null
          preview_url?: string | null
          published_at?: string | null
          review_note?: string | null
          search_text?: unknown
          showcase_at?: string | null
          showcase_by?: string | null
          showcase_order?: number | null
          status?: string
          tags?: string[]
          template_id?: string | null
          title?: string | null
          updated_at?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_reels_ad_id_fkey"
            columns: ["ad_id"]
            isOneToOne: true
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_reels_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "directory_reels_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_reports: {
        Row: {
          created_at: string
          directory_reel_id: string
          id: string
          reason: string
          reporter_email: string | null
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          directory_reel_id: string
          id?: string
          reason: string
          reporter_email?: string | null
          resolved_at?: string | null
        }
        Update: {
          created_at?: string
          directory_reel_id?: string
          id?: string
          reason?: string
          reporter_email?: string | null
          resolved_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "directory_reports_directory_reel_id_fkey"
            columns: ["directory_reel_id"]
            isOneToOne: false
            referencedRelation: "directory_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      directory_slug_history: {
        Row: {
          brand_id: string
          changed_at: string
          id: string
          old_slug: string
        }
        ComputedFields: never
        Insert: {
          brand_id: string
          changed_at?: string
          id?: string
          old_slug: string
        }
        Update: {
          brand_id?: string
          changed_at?: string
          id?: string
          old_slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "directory_slug_history_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      export_pack_purchases: {
        Row: {
          amount_cents: number
          checkout_session: string
          created_at: string
          exports: number
          id: string
          pack_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          checkout_session: string
          created_at?: string
          exports: number
          id?: string
          pack_id: string
          workspace_id: string
        }
        Update: {
          amount_cents?: number
          checkout_session?: string
          created_at?: string
          exports?: number
          id?: string
          pack_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "export_pack_purchases_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      export_usage: {
        Row: {
          created_at: string
          id: string
          project_id: string | null
          stamp: string
          watermarked: boolean
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          project_id?: string | null
          stamp: string
          watermarked?: boolean
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          project_id?: string | null
          stamp?: string
          watermarked?: boolean
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "export_usage_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      exports: {
        Row: {
          channels: string[]
          created_at: string
          error: string | null
          formats: string[]
          id: string
          project_id: string | null
          stamp: string
          status: string
          total_bytes: number
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          channels?: string[]
          created_at?: string
          error?: string | null
          formats?: string[]
          id?: string
          project_id?: string | null
          stamp: string
          status?: string
          total_bytes?: number
          updated_at?: string
          workspace_id: string
        }
        Update: {
          channels?: string[]
          created_at?: string
          error?: string | null
          formats?: string[]
          id?: string
          project_id?: string | null
          stamp?: string
          status?: string
          total_bytes?: number
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exports_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      favorite_pages: {
        Row: {
          created_at: string
          is_public: boolean
          slug: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_public?: boolean
          slug: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          is_public?: boolean
          slug?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      frames: {
        Row: {
          created_at: string
          duration_sec: number
          format_overrides: NonNullable<Json>
          headline: Json | null
          id: string
          logo_variant: string | null
          logo_visible: boolean
          photo: NonNullable<Json>
          project_id: string
          sort_order: number
          subline: Json | null
          transition_in: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_sec?: number
          format_overrides?: NonNullable<Json>
          headline?: Json | null
          id?: string
          logo_variant?: string | null
          logo_visible?: boolean
          photo?: NonNullable<Json>
          project_id: string
          sort_order?: number
          subline?: Json | null
          transition_in?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_sec?: number
          format_overrides?: NonNullable<Json>
          headline?: Json | null
          id?: string
          logo_variant?: string | null
          logo_visible?: boolean
          photo?: NonNullable<Json>
          project_id?: string
          sort_order?: number
          subline?: Json | null
          transition_in?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "frames_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_action_log: {
        Row: {
          action: string
          asset_id: string | null
          campaign_id: string | null
          created_at: string
          id: string
          request: Json | null
          response: Json | null
          success: boolean
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          asset_id?: string | null
          campaign_id?: string | null
          created_at?: string
          id?: string
          request?: Json | null
          response?: Json | null
          success?: boolean
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          asset_id?: string | null
          campaign_id?: string | null
          created_at?: string
          id?: string
          request?: Json | null
          response?: Json | null
          success?: boolean
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_action_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_assets: {
        Row: {
          asset_resource: string | null
          attempts: number
          bytes: number
          created_at: string
          customer_id: string
          error: string | null
          error_details: string | null
          file_name: string
          file_path: string
          final_url: string | null
          format: string | null
          id: string
          project_id: string
          run_after: string
          sent_by: string | null
          state: string
          title: string
          updated_at: string
          upload_resource: string | null
          upload_url: string | null
          workspace_id: string
          youtube_channel_id: string | null
          youtube_video_id: string | null
        }
        ComputedFields: never
        Insert: {
          asset_resource?: string | null
          attempts?: number
          bytes?: number
          created_at?: string
          customer_id: string
          error?: string | null
          error_details?: string | null
          file_name: string
          file_path: string
          final_url?: string | null
          format?: string | null
          id?: string
          project_id: string
          run_after?: string
          sent_by?: string | null
          state?: string
          title: string
          updated_at?: string
          upload_resource?: string | null
          upload_url?: string | null
          workspace_id: string
          youtube_channel_id?: string | null
          youtube_video_id?: string | null
        }
        Update: {
          asset_resource?: string | null
          attempts?: number
          bytes?: number
          created_at?: string
          customer_id?: string
          error?: string | null
          error_details?: string | null
          file_name?: string
          file_path?: string
          final_url?: string | null
          format?: string | null
          id?: string
          project_id?: string
          run_after?: string
          sent_by?: string | null
          state?: string
          title?: string
          updated_at?: string
          upload_resource?: string | null
          upload_url?: string | null
          workspace_id?: string
          youtube_channel_id?: string | null
          youtube_video_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_assets_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_ads_assets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_campaigns: {
        Row: {
          ad_group_resource: string | null
          ad_resource: string | null
          budget_resource: string | null
          business_name: string
          campaign_resource: string | null
          country: string
          created_at: string
          created_by: string
          currency: string
          customer_id: string
          daily_budget_micros: number
          description: string
          error: string | null
          error_details: string | null
          final_url: string
          google_campaign_id: string | null
          headline: string
          id: string
          language: string
          name: string
          project_id: string | null
          status: string
          turned_on_at: string | null
          turned_on_by: string | null
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          ad_group_resource?: string | null
          ad_resource?: string | null
          budget_resource?: string | null
          business_name: string
          campaign_resource?: string | null
          country: string
          created_at?: string
          created_by: string
          currency: string
          customer_id: string
          daily_budget_micros: number
          description: string
          error?: string | null
          error_details?: string | null
          final_url: string
          google_campaign_id?: string | null
          headline: string
          id?: string
          language: string
          name: string
          project_id?: string | null
          status?: string
          turned_on_at?: string | null
          turned_on_by?: string | null
          updated_at?: string
          workspace_id: string
        }
        Update: {
          ad_group_resource?: string | null
          ad_resource?: string | null
          budget_resource?: string | null
          business_name?: string
          campaign_resource?: string | null
          country?: string
          created_at?: string
          created_by?: string
          currency?: string
          customer_id?: string
          daily_budget_micros?: number
          description?: string
          error?: string | null
          error_details?: string | null
          final_url?: string
          google_campaign_id?: string | null
          headline?: string
          id?: string
          language?: string
          name?: string
          project_id?: string | null
          status?: string
          turned_on_at?: string | null
          turned_on_by?: string | null
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_campaigns_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_ads_campaigns_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_connections: {
        Row: {
          accounts: NonNullable<Json>
          connected_at: string
          connected_by: string | null
          currency: string | null
          customer_id: string | null
          customer_name: string | null
          google_email: string | null
          login_customer_id: string | null
          status: string
          time_zone: string | null
          token_enc: string
          updated_at: string
          workspace_id: string
          youtube_channel_id: string | null
        }
        ComputedFields: never
        Insert: {
          accounts?: NonNullable<Json>
          connected_at?: string
          connected_by?: string | null
          currency?: string | null
          customer_id?: string | null
          customer_name?: string | null
          google_email?: string | null
          login_customer_id?: string | null
          status?: string
          time_zone?: string | null
          token_enc: string
          updated_at?: string
          workspace_id: string
          youtube_channel_id?: string | null
        }
        Update: {
          accounts?: NonNullable<Json>
          connected_at?: string
          connected_by?: string | null
          currency?: string | null
          customer_id?: string | null
          customer_name?: string | null
          google_email?: string | null
          login_customer_id?: string | null
          status?: string
          time_zone?: string | null
          token_enc?: string
          updated_at?: string
          workspace_id?: string
          youtube_channel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_connections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_daily_metrics: {
        Row: {
          campaign_id: string
          clicks: number
          conversions: number
          cost_micros: number
          currency: string
          day: string
          id: string
          impressions: number
          updated_at: string
          views: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          clicks?: number
          conversions?: number
          cost_micros?: number
          currency: string
          day: string
          id?: string
          impressions?: number
          updated_at?: string
          views?: number
          workspace_id: string
        }
        Update: {
          campaign_id?: string
          clicks?: number
          conversions?: number
          cost_micros?: number
          currency?: string
          day?: string
          id?: string
          impressions?: number
          updated_at?: string
          views?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "google_ads_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_ads_daily_metrics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      google_ads_purges: {
        Row: {
          customer_id: string | null
          disconnected_at: string
          done_at: string | null
          id: string
          purge_after: string
          reason: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          customer_id?: string | null
          disconnected_at?: string
          done_at?: string | null
          id?: string
          purge_after: string
          reason: string
          workspace_id: string
        }
        Update: {
          customer_id?: string | null
          disconnected_at?: string
          done_at?: string | null
          id?: string
          purge_after?: string
          reason?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "google_ads_purges_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      guides: {
        Row: {
          categories: string[]
          cover_image: string | null
          created_at: string
          end_date: string | null
          id: string
          intro: string
          meta_description: string
          moods: string[]
          published_at: string | null
          season: string | null
          season_label: string | null
          sections: NonNullable<Json>
          seo_title: string
          slug: string
          start_date: string | null
          status: string
          title: string
          updated_at: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          categories?: string[]
          cover_image?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          intro?: string
          meta_description?: string
          moods?: string[]
          published_at?: string | null
          season?: string | null
          season_label?: string | null
          sections?: NonNullable<Json>
          seo_title?: string
          slug: string
          start_date?: string | null
          status?: string
          title: string
          updated_at?: string
          workspace_id?: string | null
        }
        Update: {
          categories?: string[]
          cover_image?: string | null
          created_at?: string
          end_date?: string | null
          id?: string
          intro?: string
          meta_description?: string
          moods?: string[]
          published_at?: string | null
          season?: string | null
          season_label?: string | null
          sections?: NonNullable<Json>
          seo_title?: string
          slug?: string
          start_date?: string | null
          status?: string
          title?: string
          updated_at?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      klaviyo_connections: {
        Row: {
          account_name: string | null
          api_key_enc: string
          connected_at: string
          connected_by: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          account_name?: string | null
          api_key_enc: string
          connected_at?: string
          connected_by?: string | null
          workspace_id: string
        }
        Update: {
          account_name?: string | null
          api_key_enc?: string
          connected_at?: string
          connected_by?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      link_draft_usage: {
        Row: {
          created_at: string
          id: string
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "link_draft_usage_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_templates: {
        Row: {
          created_at: string
          created_by: string
          html: string
          id: string
          name: string
          subject: string
          updated_at: string
          updated_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          html: string
          id?: string
          name: string
          subject?: string
          updated_at?: string
          updated_by: string
        }
        Update: {
          created_at?: string
          created_by?: string
          html?: string
          id?: string
          name?: string
          subject?: string
          updated_at?: string
          updated_by?: string
        }
        Relationships: []
      }
      meta_action_log: {
        Row: {
          action: string
          created_at: string
          id: string
          meta_object_id: string | null
          request: Json | null
          response: Json | null
          success: boolean
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          meta_object_id?: string | null
          request?: Json | null
          response?: Json | null
          success?: boolean
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          meta_object_id?: string | null
          request?: Json | null
          response?: Json | null
          success?: boolean
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: []
      }
      meta_connections: {
        Row: {
          ad_account_currency: string | null
          ad_account_id: string | null
          ad_account_name: string | null
          ad_account_timezone: string | null
          assets: NonNullable<Json>
          client_business_id: string | null
          client_business_name: string | null
          connected_at: string
          connected_by: string | null
          health_checked_at: string | null
          instagram_id: string | null
          instagram_name: string | null
          last_synced_at: string | null
          max_daily_budget: number | null
          meta_user_id: string | null
          meta_user_name: string | null
          page_id: string | null
          page_name: string | null
          permissions: Json | null
          pixel_id: string | null
          status: string
          token_enc: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          ad_account_currency?: string | null
          ad_account_id?: string | null
          ad_account_name?: string | null
          ad_account_timezone?: string | null
          assets?: NonNullable<Json>
          client_business_id?: string | null
          client_business_name?: string | null
          connected_at?: string
          connected_by?: string | null
          health_checked_at?: string | null
          instagram_id?: string | null
          instagram_name?: string | null
          last_synced_at?: string | null
          max_daily_budget?: number | null
          meta_user_id?: string | null
          meta_user_name?: string | null
          page_id?: string | null
          page_name?: string | null
          permissions?: Json | null
          pixel_id?: string | null
          status?: string
          token_enc: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          ad_account_currency?: string | null
          ad_account_id?: string | null
          ad_account_name?: string | null
          ad_account_timezone?: string | null
          assets?: NonNullable<Json>
          client_business_id?: string | null
          client_business_name?: string | null
          connected_at?: string
          connected_by?: string | null
          health_checked_at?: string | null
          instagram_id?: string | null
          instagram_name?: string | null
          last_synced_at?: string | null
          max_daily_budget?: number | null
          meta_user_id?: string | null
          meta_user_name?: string | null
          page_id?: string | null
          page_name?: string | null
          permissions?: Json | null
          pixel_id?: string | null
          status?: string
          token_enc?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "meta_connections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      meta_deletion_requests: {
        Row: {
          code: string
          completed_at: string
          confirmation_code: string | null
          meta_user_id: string | null
          requested_at: string
          status: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          code?: string
          completed_at?: string
          confirmation_code?: string | null
          meta_user_id?: string | null
          requested_at?: string
          status?: string
          workspace_id?: string | null
        }
        Update: {
          code?: string
          completed_at?: string
          confirmation_code?: string | null
          meta_user_id?: string | null
          requested_at?: string
          status?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      meta_insights_daily: {
        Row: {
          ad_account_id: string
          ad_id: string
          adset_id: string | null
          campaign_id: string | null
          clicks: number
          currency: string | null
          date: string
          id: string
          impressions: number
          landing_page_views: number
          purchase_value: number
          purchases: number
          reach: number
          spend: number
          synced_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          ad_account_id: string
          ad_id: string
          adset_id?: string | null
          campaign_id?: string | null
          clicks?: number
          currency?: string | null
          date: string
          id?: string
          impressions?: number
          landing_page_views?: number
          purchase_value?: number
          purchases?: number
          reach?: number
          spend?: number
          synced_at?: string
          workspace_id: string
        }
        Update: {
          ad_account_id?: string
          ad_id?: string
          adset_id?: string | null
          campaign_id?: string | null
          clicks?: number
          currency?: string | null
          date?: string
          id?: string
          impressions?: number
          landing_page_views?: number
          purchase_value?: number
          purchases?: number
          reach?: number
          spend?: number
          synced_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      meta_jobs: {
        Row: {
          attempts: number
          created_at: string
          id: string
          job_type: string
          last_error: string | null
          payload: NonNullable<Json>
          run_after: string
          status: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: string
          job_type: string
          last_error?: string | null
          payload?: NonNullable<Json>
          run_after?: string
          status?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          job_type?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          run_after?: string
          status?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      meta_objects: {
        Row: {
          daily_budget_cents: number | null
          effective_status: string | null
          end_time: string | null
          id: string
          level: string
          meta_id: string
          name: string | null
          parent_meta_id: string | null
          raw: NonNullable<Json>
          reel_id: string | null
          status: string | null
          synced_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          daily_budget_cents?: number | null
          effective_status?: string | null
          end_time?: string | null
          id?: string
          level: string
          meta_id: string
          name?: string | null
          parent_meta_id?: string | null
          raw?: NonNullable<Json>
          reel_id?: string | null
          status?: string | null
          synced_at?: string
          workspace_id: string
        }
        Update: {
          daily_budget_cents?: number | null
          effective_status?: string | null
          end_time?: string | null
          id?: string
          level?: string
          meta_id?: string
          name?: string | null
          parent_meta_id?: string | null
          raw?: NonNullable<Json>
          reel_id?: string | null
          status?: string | null
          synced_at?: string
          workspace_id?: string
        }
        Relationships: []
      }
      mood_aliases: {
        Row: {
          alias: string
          created_at: string
          target: string
        }
        ComputedFields: never
        Insert: {
          alias: string
          created_at?: string
          target: string
        }
        Update: {
          alias?: string
          created_at?: string
          target?: string
        }
        Relationships: []
      }
      mood_families: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      mood_remap_backup: {
        Row: {
          created_at: string
          id: number
          moods: string[]
          row_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          moods: string[]
          row_id: string
          table_name: string
        }
        Update: {
          created_at?: string
          id?: number
          moods?: string[]
          row_id?: string
          table_name?: string
        }
        Relationships: []
      }
      mood_requests: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          id: string
          name: string
          note: string | null
          requested_by: string
          status: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          name: string
          note?: string | null
          requested_by: string
          status?: string
          workspace_id?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          id?: string
          name?: string
          note?: string | null
          requested_by?: string
          status?: string
          workspace_id?: string | null
        }
        Relationships: []
      }
      moods: {
        Row: {
          created_at: string
          family: string
          family_id: string | null
          id: string
          intro_draft: string | null
          kind: string
          meta_description: string
          meta_description_draft: string | null
          name: string
          page_intro: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          family: string
          family_id?: string | null
          id?: string
          intro_draft?: string | null
          kind?: string
          meta_description?: string
          meta_description_draft?: string | null
          name: string
          page_intro?: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          family?: string
          family_id?: string | null
          id?: string
          intro_draft?: string | null
          kind?: string
          meta_description?: string
          meta_description_draft?: string | null
          name?: string
          page_intro?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "moods_family_id_fkey"
            columns: ["family_id"]
            isOneToOne: false
            referencedRelation: "mood_families"
            referencedColumns: ["id"]
          },
        ]
      }
      page_views: {
        Row: {
          city: string | null
          country: string | null
          created_at: string
          device: string | null
          host: string | null
          id: string
          path: string
          referrer: string | null
          session_id: string
          utm_campaign: string | null
          utm_medium: string | null
          utm_source: string | null
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          host?: string | null
          id?: string
          path: string
          referrer?: string | null
          session_id: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id: string
        }
        Update: {
          city?: string | null
          country?: string | null
          created_at?: string
          device?: string | null
          host?: string | null
          id?: string
          path?: string
          referrer?: string | null
          session_id?: string
          utm_campaign?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          visitor_id?: string
        }
        Relationships: []
      }
      permission_log: {
        Row: {
          action: string
          ad_id: string | null
          brand_id: string
          created_at: string
          directory_reel_id: string | null
          email: string
          full_name: string
          id: string
          ip_address: string | null
          job_title: string | null
          user_agent: string | null
          user_id: string
          wording_text: string
          wording_version: string
        }
        ComputedFields: never
        Insert: {
          action: string
          ad_id?: string | null
          brand_id: string
          created_at?: string
          directory_reel_id?: string | null
          email?: string
          full_name: string
          id?: string
          ip_address?: string | null
          job_title?: string | null
          user_agent?: string | null
          user_id?: string
          wording_text: string
          wording_version: string
        }
        Update: {
          action?: string
          ad_id?: string | null
          brand_id?: string
          created_at?: string
          directory_reel_id?: string | null
          email?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          job_title?: string | null
          user_agent?: string | null
          user_id?: string
          wording_text?: string
          wording_version?: string
        }
        Relationships: [
          {
            foreignKeyName: "permission_log_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_limits: {
        Row: {
          ai_copy: boolean
          clean_exports: number | null
          creative_brief: boolean
          exports: number
          exports_lifetime: boolean
          html5: boolean
          insights: boolean
          integrations: boolean
          link_drafts: number | null
          link_drafts_lifetime: boolean
          named_kits: number | null
          priority_support: boolean
          seats: number
          shared_kits: boolean
          shared_templates: boolean
          storage_gb: number
          tier: string
        }
        ComputedFields: never
        Insert: {
          ai_copy: boolean
          clean_exports?: number | null
          creative_brief: boolean
          exports: number
          exports_lifetime?: boolean
          html5: boolean
          insights: boolean
          integrations: boolean
          link_drafts?: number | null
          link_drafts_lifetime?: boolean
          named_kits?: number | null
          priority_support: boolean
          seats: number
          shared_kits: boolean
          shared_templates: boolean
          storage_gb: number
          tier: string
        }
        Update: {
          ai_copy?: boolean
          clean_exports?: number | null
          creative_brief?: boolean
          exports?: number
          exports_lifetime?: boolean
          html5?: boolean
          insights?: boolean
          integrations?: boolean
          link_drafts?: number | null
          link_drafts_lifetime?: boolean
          named_kits?: number | null
          priority_support?: boolean
          seats?: number
          shared_kits?: boolean
          shared_templates?: boolean
          storage_gb?: number
          tier?: string
        }
        Relationships: []
      }
      plans: {
        Row: {
          amount_cents: number
          id: string
          interval: string
          monthly_exports: number | null
          name: string
          price_id: string
          seats: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          amount_cents: number
          id: string
          interval: string
          monthly_exports?: number | null
          name: string
          price_id: string
          seats?: number
          sort_order?: number
        }
        Update: {
          amount_cents?: number
          id?: string
          interval?: string
          monthly_exports?: number | null
          name?: string
          price_id?: string
          seats?: number
          sort_order?: number
        }
        Relationships: []
      }
      product_clicks: {
        Row: {
          created_at: string
          id: string
          product_id: string
          reel_id: string | null
          site_reel_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id: string
          reel_id?: string | null
          site_reel_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string
          reel_id?: string | null
          site_reel_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_clicks_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "reel_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_clicks_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "directory_reels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_clicks_site_reel_id_fkey"
            columns: ["site_reel_id"]
            isOneToOne: false
            referencedRelation: "site_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          referral_code: string | null
          signup_landing_path: string | null
          signup_ref: string | null
          signup_referrer_host: string | null
          signup_source_saved_at: string | null
          signup_utm_campaign: string | null
          signup_utm_medium: string | null
          signup_utm_source: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          referral_code?: string | null
          signup_landing_path?: string | null
          signup_ref?: string | null
          signup_referrer_host?: string | null
          signup_source_saved_at?: string | null
          signup_utm_campaign?: string | null
          signup_utm_medium?: string | null
          signup_utm_source?: string | null
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          referral_code?: string | null
          signup_landing_path?: string | null
          signup_ref?: string | null
          signup_referrer_host?: string | null
          signup_source_saved_at?: string | null
          signup_utm_campaign?: string | null
          signup_utm_medium?: string | null
          signup_utm_source?: string | null
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          archived_at: string | null
          brand_kit_id: string | null
          channels: string[]
          cover_frame_id: string | null
          created_at: string
          created_by: string | null
          custom_formats: string[]
          deleted_at: string | null
          duration_sec: number
          end_card: NonNullable<Json>
          exported: boolean
          exported_formats: string[]
          formats: string[]
          id: string
          is_template: boolean
          logo: NonNullable<Json>
          meta_status: string | null
          name: string
          on_aimante: boolean
          pace: string
          preview_path: string | null
          primary_format: string
          roas_28d: number | null
          search_text: string
          tags: string[]
          template_id: string | null
          thumb_path: string | null
          thumbnail_url: string | null
          updated_at: string
          views_7d: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          brand_kit_id?: string | null
          channels?: string[]
          cover_frame_id?: string | null
          created_at?: string
          created_by?: string | null
          custom_formats?: string[]
          deleted_at?: string | null
          duration_sec?: number
          end_card?: NonNullable<Json>
          exported?: boolean
          exported_formats?: string[]
          formats?: string[]
          id?: string
          is_template?: boolean
          logo?: NonNullable<Json>
          meta_status?: string | null
          name?: string
          on_aimante?: boolean
          pace?: string
          preview_path?: string | null
          primary_format?: string
          roas_28d?: number | null
          search_text?: string
          tags?: string[]
          template_id?: string | null
          thumb_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          views_7d?: number
          workspace_id: string
        }
        Update: {
          archived_at?: string | null
          brand_kit_id?: string | null
          channels?: string[]
          cover_frame_id?: string | null
          created_at?: string
          created_by?: string | null
          custom_formats?: string[]
          deleted_at?: string | null
          duration_sec?: number
          end_card?: NonNullable<Json>
          exported?: boolean
          exported_formats?: string[]
          formats?: string[]
          id?: string
          is_template?: boolean
          logo?: NonNullable<Json>
          meta_status?: string | null
          name?: string
          on_aimante?: boolean
          pace?: string
          preview_path?: string | null
          primary_format?: string
          roas_28d?: number | null
          search_text?: string
          tags?: string[]
          template_id?: string | null
          thumb_path?: string | null
          thumbnail_url?: string | null
          updated_at?: string
          views_7d?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_brand_kit_id_fkey"
            columns: ["brand_kit_id"]
            isOneToOne: false
            referencedRelation: "brand_kits"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_channel_sends: {
        Row: {
          channel: string
          file_name: string | null
          id: string
          project_id: string
          sent_at: string
          sent_by: string | null
          target: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          file_name?: string | null
          id?: string
          project_id: string
          sent_at?: string
          sent_by?: string | null
          target?: string | null
          workspace_id: string
        }
        Update: {
          channel?: string
          file_name?: string | null
          id?: string
          project_id?: string
          sent_at?: string
          sent_by?: string | null
          target?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_channel_sends_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reel_channel_sends_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_collection_items: {
        Row: {
          collection_id: string
          created_at: string
          project_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          project_id: string
          workspace_id: string
        }
        Update: {
          collection_id?: string
          created_at?: string
          project_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_collection_items_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "reel_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reel_collection_items_project_id_fkey"
            columns: ["project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_collections: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_collections_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_draft_usage: {
        Row: {
          attempts: number
          draft_day: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          draft_day: string
          workspace_id: string
        }
        Update: {
          attempts?: number
          draft_day?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_draft_usage_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_products: {
        Row: {
          availability: string
          catalog_id: string | null
          created_at: string
          currency: string
          id: string
          image_path: string | null
          image_url: string | null
          last_synced_at: string | null
          name: string
          position: number
          price: number | null
          reel_id: string | null
          site_reel_id: string | null
          source_type: string
          sync_failures: number
          url: string
        }
        ComputedFields: never
        Insert: {
          availability?: string
          catalog_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          last_synced_at?: string | null
          name: string
          position?: number
          price?: number | null
          reel_id?: string | null
          site_reel_id?: string | null
          source_type?: string
          sync_failures?: number
          url: string
        }
        Update: {
          availability?: string
          catalog_id?: string | null
          created_at?: string
          currency?: string
          id?: string
          image_path?: string | null
          image_url?: string | null
          last_synced_at?: string | null
          name?: string
          position?: number
          price?: number | null
          reel_id?: string | null
          site_reel_id?: string | null
          source_type?: string
          sync_failures?: number
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_products_catalog_id_fkey"
            columns: ["catalog_id"]
            isOneToOne: false
            referencedRelation: "brand_catalog"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reel_products_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "directory_reels"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reel_products_site_reel_id_fkey"
            columns: ["site_reel_id"]
            isOneToOne: false
            referencedRelation: "site_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      reel_saved_views: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          params: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          params?: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          params?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reel_saved_views_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          created_at: string
          credited_workspace_id: string | null
          referred_user_id: string
          referrer_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credited_workspace_id?: string | null
          referred_user_id: string
          referrer_user_id: string
        }
        Update: {
          created_at?: string
          credited_workspace_id?: string | null
          referred_user_id?: string
          referrer_user_id?: string
        }
        Relationships: []
      }
      shopify_compliance_requests: {
        Row: {
          app: string
          customer_id: string | null
          data_request_id: string | null
          detail: string | null
          id: string
          received_at: string
          shop_domain: string
          shop_id: string | null
          status: string
          topic: string
          webhook_id: string
        }
        ComputedFields: never
        Insert: {
          app: string
          customer_id?: string | null
          data_request_id?: string | null
          detail?: string | null
          id?: string
          received_at?: string
          shop_domain: string
          shop_id?: string | null
          status: string
          topic: string
          webhook_id: string
        }
        Update: {
          app?: string
          customer_id?: string | null
          data_request_id?: string | null
          detail?: string | null
          id?: string
          received_at?: string
          shop_domain?: string
          shop_id?: string | null
          status?: string
          topic?: string
          webhook_id?: string
        }
        Relationships: []
      }
      shopify_shops: {
        Row: {
          access_token: string
          aimante_opt_in: boolean
          app: string
          billing_period: string | null
          billing_source: string
          branding_synced_at: string | null
          display_host: string | null
          id: string
          installed_at: string
          last_checked_at: string | null
          last_uninstalled_at: string | null
          linked_user_id: string | null
          plan_cancel_at_end: boolean
          plan_cycle_end: string | null
          plan_cycle_start: string | null
          plan_handle: string
          plan_pending_handle: string | null
          refresh_token: string | null
          refresh_token_expires_at: string | null
          scopes: string | null
          shop_domain: string
          shop_gid: string | null
          shop_name: string | null
          staff_plan: string | null
          staff_plan_until: string | null
          storefront_token: string | null
          token_expires_at: string | null
          uninstalled_at: string | null
          updated_at: string
          upgrade_return_project: string | null
          web_workspace_id: string | null
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          access_token: string
          aimante_opt_in?: boolean
          app?: string
          billing_period?: string | null
          billing_source?: string
          branding_synced_at?: string | null
          display_host?: string | null
          id?: string
          installed_at?: string
          last_checked_at?: string | null
          last_uninstalled_at?: string | null
          linked_user_id?: string | null
          plan_cancel_at_end?: boolean
          plan_cycle_end?: string | null
          plan_cycle_start?: string | null
          plan_handle?: string
          plan_pending_handle?: string | null
          refresh_token?: string | null
          refresh_token_expires_at?: string | null
          scopes?: string | null
          shop_domain: string
          shop_gid?: string | null
          shop_name?: string | null
          staff_plan?: string | null
          staff_plan_until?: string | null
          storefront_token?: string | null
          token_expires_at?: string | null
          uninstalled_at?: string | null
          updated_at?: string
          upgrade_return_project?: string | null
          web_workspace_id?: string | null
          workspace_id?: string | null
        }
        Update: {
          access_token?: string
          aimante_opt_in?: boolean
          app?: string
          billing_period?: string | null
          billing_source?: string
          branding_synced_at?: string | null
          display_host?: string | null
          id?: string
          installed_at?: string
          last_checked_at?: string | null
          last_uninstalled_at?: string | null
          linked_user_id?: string | null
          plan_cancel_at_end?: boolean
          plan_cycle_end?: string | null
          plan_cycle_start?: string | null
          plan_handle?: string
          plan_pending_handle?: string | null
          refresh_token?: string | null
          refresh_token_expires_at?: string | null
          scopes?: string | null
          shop_domain?: string
          shop_gid?: string | null
          shop_name?: string | null
          staff_plan?: string | null
          staff_plan_until?: string | null
          storefront_token?: string | null
          token_expires_at?: string | null
          uninstalled_at?: string | null
          updated_at?: string
          upgrade_return_project?: string | null
          web_workspace_id?: string | null
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shopify_shops_linked_user_id_fkey"
            columns: ["linked_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["user_id"]
          },
          {
            foreignKeyName: "shopify_shops_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      site_reel_favorites: {
        Row: {
          created_at: string
          reel_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          reel_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          reel_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "site_reel_favorites_reel_id_fkey"
            columns: ["reel_id"]
            isOneToOne: false
            referencedRelation: "site_reels"
            referencedColumns: ["id"]
          },
        ]
      }
      site_reels: {
        Row: {
          brand: string
          brand_id: string | null
          category: string
          created_at: string
          description: string
          display_title: string | null
          format: string
          href: string | null
          id: string
          moods: string[]
          photos: number
          poster_url: string | null
          preview_url: string | null
          published: boolean
          seconds: number
          sort_order: number
          title: string
          updated_at: string
          video_url: string
          video_webm_url: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          brand_id?: string | null
          category?: string
          created_at?: string
          description?: string
          display_title?: string | null
          format?: string
          href?: string | null
          id?: string
          moods?: string[]
          photos?: number
          poster_url?: string | null
          preview_url?: string | null
          published?: boolean
          seconds?: number
          sort_order?: number
          title: string
          updated_at?: string
          video_url: string
          video_webm_url?: string | null
        }
        Update: {
          brand?: string
          brand_id?: string | null
          category?: string
          created_at?: string
          description?: string
          display_title?: string | null
          format?: string
          href?: string | null
          id?: string
          moods?: string[]
          photos?: number
          poster_url?: string | null
          preview_url?: string | null
          published?: boolean
          seconds?: number
          sort_order?: number
          title?: string
          updated_at?: string
          video_url?: string
          video_webm_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "site_reels_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "directory_brands"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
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
          value?: NonNullable<Json>
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      storage_alerts: {
        Row: {
          alerted_at: string
          limit_bytes: number
          used_bytes: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          alerted_at?: string
          limit_bytes: number
          used_bytes: number
          workspace_id: string
        }
        Update: {
          alerted_at?: string
          limit_bytes?: number
          used_bytes?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "storage_alerts_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      support_sessions: {
        Row: {
          admin_user_id: string
          created_at: string
          ended_at: string | null
          expires_at: string
          id: string
          reason: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          reason: string
          workspace_id: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          ended_at?: string | null
          expires_at?: string
          id?: string
          reason?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_sessions_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_replies: {
        Row: {
          admin_user_id: string
          created_at: string
          delivery_status: string
          id: string
          message: string
          recipient_email: string
          sent_at: string | null
          ticket_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          delivery_status?: string
          id: string
          message: string
          recipient_email: string
          sent_at?: string | null
          ticket_id: string
          workspace_id: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          delivery_status?: string
          id?: string
          message?: string
          recipient_email?: string
          sent_at?: string | null
          ticket_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_replies_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          ad_id: string | null
          attachment_url: string | null
          created_at: string
          id: string
          message: string
          priority: string
          status: string
          topic: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          ad_id?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          message: string
          priority?: string
          status?: string
          topic: string
          user_id?: string
          workspace_id: string
        }
        Update: {
          ad_id?: string | null
          attachment_url?: string | null
          created_at?: string
          id?: string
          message?: string
          priority?: string
          status?: string
          topic?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      template_events: {
        Row: {
          action: string
          created_at: string
          id: string
          template_id: string
          user_id: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          template_id: string
          user_id?: string | null
          version?: number | null
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          template_id?: string
          user_id?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "template_events_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "templates"
            referencedColumns: ["id"]
          },
        ]
      }
      templates: {
        Row: {
          audience: string[]
          created_at: string
          created_by: string | null
          description: string | null
          draft: Json | null
          featured: boolean
          format: string | null
          id: string
          is_reusable: boolean
          name: string
          new_until: string | null
          published_at: string | null
          settings: NonNullable<Json>
          shopify_stores: string[]
          slides: NonNullable<Json>
          slug: string | null
          sort_order: number
          source: string
          status: string
          style: NonNullable<Json>
          thumbnail_url: string | null
          updated_at: string
          updated_by: string | null
          version: number
          visibility: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          audience?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          draft?: Json | null
          featured?: boolean
          format?: string | null
          id?: string
          is_reusable?: boolean
          name?: string
          new_until?: string | null
          published_at?: string | null
          settings?: NonNullable<Json>
          shopify_stores?: string[]
          slides?: NonNullable<Json>
          slug?: string | null
          sort_order?: number
          source?: string
          status?: string
          style?: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visibility?: string
          workspace_id?: string | null
        }
        Update: {
          audience?: string[]
          created_at?: string
          created_by?: string | null
          description?: string | null
          draft?: Json | null
          featured?: boolean
          format?: string | null
          id?: string
          is_reusable?: boolean
          name?: string
          new_until?: string | null
          published_at?: string | null
          settings?: NonNullable<Json>
          shopify_stores?: string[]
          slides?: NonNullable<Json>
          slug?: string | null
          sort_order?: number
          source?: string
          status?: string
          style?: NonNullable<Json>
          thumbnail_url?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visibility?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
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
        ComputedFields: never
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
      workspace_billing: {
        Row: {
          business_banner_dismissed_at: string | null
          business_offer_choice: string | null
          business_offer_chosen_at: string | null
          business_offer_sent_at: string | null
          cancel_at_period_end: boolean
          comp_plan: string | null
          comp_until: string | null
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          environment: string
          extra_exports: number
          extra_seats: number
          grandfathered_exports: number | null
          last_topup_session: string | null
          pack_nudge_dismissed_at: string | null
          plan: string
          referral_credits: number
          status: string
          storage_addon_units: number
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          team_trial_converted_at: string | null
          team_trial_ends_at: string | null
          team_trial_started_at: string | null
          trial_ends_at: string
          updated_at: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          business_banner_dismissed_at?: string | null
          business_offer_choice?: string | null
          business_offer_chosen_at?: string | null
          business_offer_sent_at?: string | null
          cancel_at_period_end?: boolean
          comp_plan?: string | null
          comp_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          extra_exports?: number
          extra_seats?: number
          grandfathered_exports?: number | null
          last_topup_session?: string | null
          pack_nudge_dismissed_at?: string | null
          plan?: string
          referral_credits?: number
          status?: string
          storage_addon_units?: number
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          team_trial_converted_at?: string | null
          team_trial_ends_at?: string | null
          team_trial_started_at?: string | null
          trial_ends_at?: string
          updated_at?: string
          workspace_id: string
        }
        Update: {
          business_banner_dismissed_at?: string | null
          business_offer_choice?: string | null
          business_offer_chosen_at?: string | null
          business_offer_sent_at?: string | null
          cancel_at_period_end?: boolean
          comp_plan?: string | null
          comp_until?: string | null
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          environment?: string
          extra_exports?: number
          extra_seats?: number
          grandfathered_exports?: number | null
          last_topup_session?: string | null
          pack_nudge_dismissed_at?: string | null
          plan?: string
          referral_credits?: number
          status?: string
          storage_addon_units?: number
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          team_trial_converted_at?: string | null
          team_trial_ends_at?: string | null
          team_trial_started_at?: string | null
          trial_ends_at?: string
          updated_at?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_billing_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: true
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          role: string
          token: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          token?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          role?: string
          token?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_invites_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspace_members: {
        Row: {
          created_at: string
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      workspaces: {
        Row: {
          created_at: string
          id: string
          name: string
          owner_id: string | null
          suspended_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          owner_id?: string | null
          suspended_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          owner_id?: string | null
          suspended_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      google_ads_campaign_totals: {
        Row: {
          campaign_id: string | null
          clicks: number | null
          conversions: number | null
          cost_micros: number | null
          currency: string | null
          first_day: string | null
          impressions: number | null
          last_day: string | null
          updated_at: string | null
          views: number | null
          workspace_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "google_ads_daily_metrics_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "google_ads_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "google_ads_daily_metrics_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_invite: { Args: { _token: string }; Returns: string }
      accept_my_invites: { Args: Record<PropertyKey, never>; Returns: string }
      admin_delete_draft_brand: {
        Args: { _admin: string; _brand: string }
        Returns: boolean
      }
      admin_storage_by_workspace: {
        Args: Record<PropertyKey, never>
        Returns: {
          bytes: number
          workspace_id: string
        }[]
      }
      approve_brand_request: {
        Args: { _admin_id: string; _admin_note?: string; _request_id: string }
        Returns: string
      }
      billing_covered: { Args: { _src: string }; Returns: string[] }
      billing_source: { Args: { _ws: string }; Returns: string }
      brand_kits_enabled: { Args: { _ws: string }; Returns: boolean }
      brand_visible: { Args: { _brand: string }; Returns: boolean }
      brands_visible: { Args: { _brands: string[] }; Returns: string[] }
      brief_ok: { Args: { b: Json }; Returns: boolean }
      can_save_export: {
        Args: { _stamp: string; _ws: string }
        Returns: boolean
      }
      category_slug: { Args: { c: string }; Returns: string }
      claim_link_draft: { Args: { _ws: string }; Returns: Json }
      claim_meta_jobs: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          created_at: string
          id: string
          job_type: string
          last_error: string | null
          payload: NonNullable<Json>
          run_after: string
          status: string
          updated_at: string
          workspace_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "meta_jobs"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_reel_draft: { Args: { _ws: string }; Returns: Json }
      complete_meta_deletion: { Args: { _user_id: string }; Returns: string }
      consume_brand_request_limit: {
        Args: { _visitor_hash: string }
        Returns: boolean
      }
      consume_invite_check_limit: {
        Args: { _visitor_hash: string }
        Returns: boolean
      }
      decline_brand_request: {
        Args: { _admin_id: string; _admin_note: string; _request_id: string }
        Returns: boolean
      }
      delete_workspace: { Args: { _ws: string }; Returns: undefined }
      directory_effective_plan: { Args: { _ws: string }; Returns: string }
      directory_faceted_search: {
        Args: {
          f_brands?: string[]
          f_categories?: string[]
          f_moods?: string[]
          page?: number
          page_size?: number
          q?: string
          seed?: string
        }
        Returns: Json
      }
      directory_like_counts: {
        Args: { _ids: string[] }
        Returns: {
          likes: number
          target_id: string
        }[]
      }
      directory_paid_plans: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      directory_reel_save_counts: {
        Args: { _ids: string[] }
        Returns: {
          reel_id: string
          saves: number
        }[]
      }
      directory_reel_weekly_views: {
        Args: { _ids: string[] }
        Returns: {
          kind: string
          reel_id: string
          views: number
        }[]
      }
      dismiss_business_banner: { Args: { _ws: string }; Returns: boolean }
      dismiss_pack_nudge: { Args: { _ws: string }; Returns: boolean }
      effective_billing: { Args: { _ws: string }; Returns: Json }
      ensure_shop_workspace: { Args: { _shop: string }; Returns: string }
      ensure_workspace: { Args: Record<PropertyKey, never>; Returns: string }
      export_status: { Args: { _ws: string }; Returns: Json }
      featured_plans: { Args: Record<PropertyKey, never>; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_support_session: { Args: { _ws: string }; Returns: boolean }
      in_other_team: { Args: { _uid: string; _ws: string }; Returns: string }
      is_brand_member: { Args: { _brand: string }; Returns: boolean }
      is_featured_brand: { Args: { _brand: string }; Returns: boolean }
      is_platform_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_workspace_admin: { Args: { _ws: string }; Returns: boolean }
      is_workspace_member: { Args: { _ws: string }; Returns: boolean }
      is_workspace_owner: { Args: { _ws: string }; Returns: boolean }
      join_password_info: { Args: { _ws: string }; Returns: Json }
      join_with_password: {
        Args: { _password: string; _ws: string }
        Returns: string
      }
      kit_shared: { Args: { _ws: string }; Returns: boolean }
      kit_workspaces: { Args: { _ws: string }; Returns: string[] }
      link_draft_status: { Args: { _ws: string }; Returns: Json }
      my_referral: { Args: Record<PropertyKey, never>; Returns: Json }
      ratio_of_wh: { Args: { _h: number; _w: number }; Returns: string }
      record_directory_reel_open: {
        Args: { _event_id: string; _kind: string; _reel_id: string }
        Returns: boolean
      }
      record_export: {
        Args: { _project: string; _stamp: string; _ws: string }
        Returns: boolean
      }
      record_outreach_event: {
        Args: { _id: string; _kind: string }
        Returns: undefined
      }
      record_signup_source: {
        Args: {
          _landing_path: string
          _ref: string
          _referrer_host: string
          _utm_campaign: string
          _utm_medium: string
          _utm_source: string
        }
        Returns: boolean
      }
      refresh_reel_search: { Args: { _p: string }; Returns: undefined }
      refresh_reel_stats: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      search_directory: {
        Args: { q?: string; size?: string }
        Returns: {
          ad_id: string
          brand_id: string
          brand_name: string
          brand_slug: string
          category: string
          featured: boolean
          formats: string[]
          moods: string[]
          poster_url: string
          preview_url: string
          reel_id: string
          score: number
          tags: string[]
          template_name: string
        }[]
      }
      set_default_brand_kit: {
        Args: { _kit: string; _ws: string }
        Returns: undefined
      }
      set_join_password: {
        Args: { _password: string; _ws: string }
        Returns: boolean
      }
      slug_status: { Args: { _brand?: string; _slug: string }; Returns: string }
      start_team_trial: { Args: { _ws: string }; Returns: Json }
      team_trial_status: { Args: { _ws: string }; Returns: Json }
      workspace_is_team: { Args: { _ws: string }; Returns: boolean }
      workspace_member_list: {
        Args: { _ws: string }
        Returns: {
          created_at: string
          display_name: string
          email: string
          role: string
          user_id: string
        }[]
      }
      workspace_seat_activity: {
        Args: { _ws: string }
        Returns: {
          created_at: string
          display_name: string
          email: string
          last_sign_in_at: string
          role: string
          user_id: string
        }[]
      }
      workspace_seats: { Args: { _ws: string }; Returns: number }
      workspace_storage_files: {
        Args: { _ws: string }
        Returns: {
          bytes: number
          created_at: string
          in_use: boolean
          kind: string
          name: string
        }[]
      }
    }
    Enums: {
      app_role: "admin"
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
      app_role: ["admin"],
    },
  },
} as const
