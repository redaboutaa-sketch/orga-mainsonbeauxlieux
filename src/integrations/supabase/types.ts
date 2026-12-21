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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      absences: {
        Row: {
          end_date: string
          id: string
          reason: string
          start_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          end_date: string
          id?: string
          reason?: string
          start_date: string
          user_id: string
        }
        Update: {
          end_date?: string
          id?: string
          reason?: string
          start_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "absences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      activity_log: {
        Row: {
          action: string
          at: string
          detail: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          detail?: string
          id?: string
          user_id: string
        }
        Update: {
          action?: string
          at?: string
          detail?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      attachments: {
        Row: {
          at: string
          id: string
          mime: string
          mission_id: string
          name: string
          path: string
          size: number
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: string
          mime?: string
          mission_id: string
          name: string
          path: string
          size?: number
          uploaded_by: string
        }
        Update: {
          at?: string
          id?: string
          mime?: string
          mission_id?: string
          name?: string
          path?: string
          size?: number
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "attachments_mission_id_fkey"
            columns: ["mission_id"]
            isOneToOne: false
            referencedRelation: "missions"
            referencedColumns: ["id"]
          },
        ]
      }
      bookings: {
        Row: {
          client: string
          date: string
          end_time: string
          id: string
          kind: string
          notes: string
          space: string
          start_time: string
          status: string
        }
        ComputedFields: never
        Insert: {
          client: string
          date: string
          end_time?: string
          id?: string
          kind?: string
          notes?: string
          space?: string
          start_time?: string
          status?: string
        }
        Update: {
          client?: string
          date?: string
          end_time?: string
          id?: string
          kind?: string
          notes?: string
          space?: string
          start_time?: string
          status?: string
        }
        Relationships: []
      }
      bootstrap_config: {
        Row: {
          first_admin_email: string
          id: boolean
        }
        ComputedFields: never
        Insert: {
          first_admin_email: string
          id?: boolean
        }
        Update: {
          first_admin_email?: string
          id?: boolean
        }
        Relationships: []
      }
      contents: {
        Row: {
          channel: string
          created_date: string
          id: string
          kind: string
          media_url: string
          owner_id: string | null
          post_url: string
          publish_at: string
          status: string
          text: string
          title: string
          validated_by: string | null
        }
        ComputedFields: never
        Insert: {
          channel?: string
          created_date?: string
          id?: string
          kind?: string
          media_url?: string
          owner_id?: string | null
          post_url?: string
          publish_at: string
          status?: string
          text?: string
          title: string
          validated_by?: string | null
        }
        Update: {
          channel?: string
          created_date?: string
          id?: string
          kind?: string
          media_url?: string
          owner_id?: string | null
          post_url?: string
          publish_at?: string
          status?: string
          text?: string
          title?: string
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contents_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_reports: {
        Row: {
          author_id: string
          comments: string
          contacted: number
          converted: number
          created_at: string
          date: string
          done: string
          id: string
          issues: string
          needs: string
          not_done: string
          results: string
          tomorrow: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comments?: string
          contacted?: number
          converted?: number
          created_at?: string
          date?: string
          done?: string
          id?: string
          issues?: string
          needs?: string
          not_done?: string
          results?: string
          tomorrow?: string
        }
        Update: {
          author_id?: string
          comments?: string
          contacted?: number
          converted?: number
          created_at?: string
          date?: string
          done?: string
          id?: string
          issues?: string
          needs?: string
          not_done?: string
          results?: string
          tomorrow?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_reports_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      material_requests: {
        Row: {
          activity: string
          comments: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          id: string
          items: NonNullable<Json>
          reason: string
          requester_id: string
          status: string
          urgency: string
          wanted_date: string | null
        }
        ComputedFields: never
        Insert: {
          activity?: string
          comments?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          items?: NonNullable<Json>
          reason?: string
          requester_id: string
          status?: string
          urgency?: string
          wanted_date?: string | null
        }
        Update: {
          activity?: string
          comments?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          id?: string
          items?: NonNullable<Json>
          reason?: string
          requester_id?: string
          status?: string
          urgency?: string
          wanted_date?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "material_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          at: string
          author_id: string
          body: string
          id: string
          pole_id: string | null
        }
        ComputedFields: never
        Insert: {
          at?: string
          author_id: string
          body: string
          id?: string
          pole_id?: string | null
        }
        Update: {
          at?: string
          author_id?: string
          body?: string
          id?: string
          pole_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "messages_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "messages_pole_id_fkey"
            columns: ["pole_id"]
            isOneToOne: false
            referencedRelation: "poles"
            referencedColumns: ["id"]
          },
        ]
      }
      mission_templates: {
        Row: {
          checklist: NonNullable<Json>
          created_at: string
          description: string
          estimated_minutes: number
          id: string
          instructions: string
          pole_id: string | null
          priority: string
          recurrence: string
          recurrence_days: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string
          estimated_minutes?: number
          id?: string
          instructions?: string
          pole_id?: string | null
          priority?: string
          recurrence?: string
          recurrence_days?: number | null
          title: string
        }
        Update: {
          checklist?: NonNullable<Json>
          created_at?: string
          description?: string
          estimated_minutes?: number
          id?: string
          instructions?: string
          pole_id?: string | null
          priority?: string
          recurrence?: string
          recurrence_days?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "mission_templates_pole_id_fkey"
            columns: ["pole_id"]
            isOneToOne: false
            referencedRelation: "poles"
            referencedColumns: ["id"]
          },
        ]
      }
      missions: {
        Row: {
          assignee_id: string
          associate_ids: string[]
          block_reason: string | null
          checklist: NonNullable<Json>
          comment: string | null
          correction_count: number
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_note: string | null
          description: string
          due_date: string
          due_time: string | null
          estimated_minutes: number
          id: string
          instructions: string
          links: string | null
          pole_id: string | null
          priority: string
          recurrence: string
          recurrence_days: number | null
          report: string | null
          start_date: string
          status: string
          submitted_at: string | null
          submitted_by: string | null
          time_spent_minutes: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          assignee_id: string
          associate_ids?: string[]
          block_reason?: string | null
          checklist?: NonNullable<Json>
          comment?: string | null
          correction_count?: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          description?: string
          due_date?: string
          due_time?: string | null
          estimated_minutes?: number
          id?: string
          instructions?: string
          links?: string | null
          pole_id?: string | null
          priority?: string
          recurrence?: string
          recurrence_days?: number | null
          report?: string | null
          start_date?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          time_spent_minutes?: number | null
          title: string
        }
        Update: {
          assignee_id?: string
          associate_ids?: string[]
          block_reason?: string | null
          checklist?: NonNullable<Json>
          comment?: string | null
          correction_count?: number
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_note?: string | null
          description?: string
          due_date?: string
          due_time?: string | null
          estimated_minutes?: number
          id?: string
          instructions?: string
          links?: string | null
          pole_id?: string | null
          priority?: string
          recurrence?: string
          recurrence_days?: number | null
          report?: string | null
          start_date?: string
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          time_spent_minutes?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "missions_assignee_id_fkey"
            columns: ["assignee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "missions_pole_id_fkey"
            columns: ["pole_id"]
            isOneToOne: false
            referencedRelation: "poles"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          at: string
          body: string
          id: string
          kind: string
          link: string
          read: boolean
          ref: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          body?: string
          id?: string
          kind: string
          link?: string
          read?: boolean
          ref?: string | null
          title: string
          user_id: string
        }
        Update: {
          at?: string
          body?: string
          id?: string
          kind?: string
          link?: string
          read?: boolean
          ref?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      objectives: {
        Row: {
          id: string
          label: string
          manual_done: number
          metric: string
          owner_id: string | null
          period: string
          start_date: string
          target: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          manual_done?: number
          metric?: string
          owner_id?: string | null
          period?: string
          start_date?: string
          target?: number
        }
        Update: {
          id?: string
          label?: string
          manual_done?: number
          metric?: string
          owner_id?: string | null
          period?: string
          start_date?: string
          target?: number
        }
        Relationships: [
          {
            foreignKeyName: "objectives_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          activity: string
          delivery_ref: string
          expected_date: string | null
          id: string
          invoice_ht: number | null
          invoice_ref: string
          items: NonNullable<Json>
          number: string
          order_date: string | null
          request_id: string | null
          status: string
          supplier: string
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          activity?: string
          delivery_ref?: string
          expected_date?: string | null
          id?: string
          invoice_ht?: number | null
          invoice_ref?: string
          items?: NonNullable<Json>
          number?: string
          order_date?: string | null
          request_id?: string | null
          status?: string
          supplier?: string
          vat_rate?: number
        }
        Update: {
          activity?: string
          delivery_ref?: string
          expected_date?: string | null
          id?: string
          invoice_ht?: number | null
          invoice_ref?: string
          items?: NonNullable<Json>
          number?: string
          order_date?: string | null
          request_id?: string | null
          status?: string
          supplier?: string
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "orders_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "material_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      poles: {
        Row: {
          id: string
          name: string
          tasks: string[]
        }
        ComputedFields: never
        Insert: {
          id?: string
          name: string
          tasks?: string[]
        }
        Update: {
          id?: string
          name?: string
          tasks?: string[]
        }
        Relationships: []
      }
      profiles: {
        Row: {
          access_approved: boolean
          access_requested_at: string | null
          active: boolean
          created_at: string
          first_name: string
          id: string
          job_title: string
          modules: string[]
          pole_ids: string[]
          schedule: string
          weekly_hours: number
          work_days: number[]
        }
        ComputedFields: never
        Insert: {
          access_approved?: boolean
          access_requested_at?: string | null
          active?: boolean
          created_at?: string
          first_name?: string
          id: string
          job_title?: string
          modules?: string[]
          pole_ids?: string[]
          schedule?: string
          weekly_hours?: number
          work_days?: number[]
        }
        Update: {
          access_approved?: boolean
          access_requested_at?: string | null
          active?: boolean
          created_at?: string
          first_name?: string
          id?: string
          job_title?: string
          modules?: string[]
          pole_ids?: string[]
          schedule?: string
          weekly_hours?: number
          work_days?: number[]
        }
        Relationships: []
      }
      prospects: {
        Row: {
          amount: number
          cashed: number
          contact: string
          converted_at: string | null
          first_contact: string
          id: string
          invoiced: number
          last_followup: string | null
          name: string
          next_action: string
          next_action_date: string | null
          notes: string
          owner_id: string | null
          source: string
          status: string
          wish: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          cashed?: number
          contact?: string
          converted_at?: string | null
          first_contact?: string
          id?: string
          invoiced?: number
          last_followup?: string | null
          name: string
          next_action?: string
          next_action_date?: string | null
          notes?: string
          owner_id?: string | null
          source?: string
          status?: string
          wish?: string
        }
        Update: {
          amount?: number
          cashed?: number
          contact?: string
          converted_at?: string | null
          first_contact?: string
          id?: string
          invoiced?: number
          last_followup?: string | null
          name?: string
          next_action?: string
          next_action_date?: string | null
          notes?: string
          owner_id?: string | null
          source?: string
          status?: string
          wish?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospects_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      settings: {
        Row: {
          budget_monthly: number
          due_soon_days: number
          id: string
          reminder_hours: number
        }
        ComputedFields: never
        Insert: {
          budget_monthly?: number
          due_soon_days?: number
          id?: string
          reminder_hours?: number
        }
        Update: {
          budget_monthly?: number
          due_soon_days?: number
          id?: string
          reminder_hours?: number
        }
        Relationships: []
      }
      stock_items: {
        Row: {
          category: string
          id: string
          label: string
          location: string
          min_qty: number
          price: number
          qty: number
          ref: string
          reserved: number
          supplier: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          id?: string
          label: string
          location?: string
          min_qty?: number
          price?: number
          qty?: number
          ref: string
          reserved?: number
          supplier?: string
        }
        Update: {
          category?: string
          id?: string
          label?: string
          location?: string
          min_qty?: number
          price?: number
          qty?: number
          ref?: string
          reserved?: number
          supplier?: string
        }
        Relationships: []
      }
      stock_moves: {
        Row: {
          at: string
          id: string
          item_id: string
          kind: string
          note: string
          qty: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: string
          item_id: string
          kind: string
          note?: string
          qty: number
          user_id: string
        }
        Update: {
          at?: string
          id?: string
          item_id?: string
          kind?: string
          note?: string
          qty?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_moves_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "stock_items"
            referencedColumns: ["id"]
          },
        ]
      }
      trainings: {
        Row: {
          end_date: string
          enrolled: number
          id: string
          notes: string
          room: string
          seats: number
          start_date: string
          title: string
          trainer_id: string | null
        }
        ComputedFields: never
        Insert: {
          end_date: string
          enrolled?: number
          id?: string
          notes?: string
          room?: string
          seats?: number
          start_date: string
          title: string
          trainer_id?: string | null
        }
        Update: {
          end_date?: string
          enrolled?: number
          id?: string
          notes?: string
          room?: string
          seats?: number
          start_date?: string
          title?: string
          trainer_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "trainings_trainer_id_fkey"
            columns: ["trainer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _log: { Args: { _action: string; _detail: string }; Returns: undefined }
      _my_name: { Args: Record<PropertyKey, never>; Returns: string }
      _notify: {
        Args: {
          _body: string
          _kind: string
          _link: string
          _ref: string
          _title: string
          _user: string
        }
        Returns: undefined
      }
      _notify_admins: {
        Args: {
          _body: string
          _kind: string
          _link: string
          _ref: string
          _title: string
        }
        Returns: undefined
      }
      approve_member_access: { Args: { _user: string }; Returns: undefined }
      can_use: { Args: { _module: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      receive_order: {
        Args: {
          _delivery_ref: string
          _invoice_ht: number
          _invoice_ref: string
          _order: string
          _received: number[]
        }
        Returns: undefined
      }
      request_access: { Args: Record<PropertyKey, never>; Returns: undefined }
      stock_move: {
        Args: { _item: string; _kind: string; _note: string; _qty: number }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "collaborateur"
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
      app_role: ["admin", "collaborateur"],
    },
  },
} as const
