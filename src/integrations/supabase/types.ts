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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_settings: {
        Row: {
          address: string
          buffer_min: number
          business_name: string
          capacity: number
          id: number
          logo_url: string | null
          max_advance_days: number
          message_template: string
          payment_methods: string
          phone: string
          slot_interval_min: number
        }
        ComputedFields: never
        Insert: {
          address?: string
          buffer_min?: number
          business_name?: string
          capacity?: number
          id?: number
          logo_url?: string | null
          max_advance_days?: number
          message_template?: string
          payment_methods?: string
          phone?: string
          slot_interval_min?: number
        }
        Update: {
          address?: string
          buffer_min?: number
          business_name?: string
          capacity?: number
          id?: number
          logo_url?: string | null
          max_advance_days?: number
          message_template?: string
          payment_methods?: string
          phone?: string
          slot_interval_min?: number
        }
        Relationships: []
      }
      appointment_items: {
        Row: {
          appointment_id: string
          duration_min: number
          id: string
          is_addon: boolean
          name: string
          price: number
          service_id: string | null
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          duration_min: number
          id?: string
          is_addon?: boolean
          name: string
          price: number
          service_id?: string | null
        }
        Update: {
          appointment_id?: string
          duration_min?: number
          id?: string
          is_addon?: boolean
          name?: string
          price?: number
          service_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "appointment_items_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointment_items_service_id_fkey"
            columns: ["service_id"]
            isOneToOne: false
            referencedRelation: "services"
            referencedColumns: ["id"]
          },
        ]
      }
      appointment_photos: {
        Row: {
          appointment_id: string
          caption: string
          created_at: string
          id: string
          path: string
          published: boolean
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          caption?: string
          created_at?: string
          id?: string
          path: string
          published?: boolean
        }
        Update: {
          appointment_id?: string
          caption?: string
          created_at?: string
          id?: string
          path?: string
          published?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "appointment_photos_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      appointments: {
        Row: {
          adjustment_total: number
          brand: string
          code: string
          color: string
          created_at: string
          customer_id: string | null
          customer_name: string
          duration_min: number
          email: string | null
          end_at: string
          finished_at: string | null
          id: string
          model: string
          notes: string
          phone: string
          plate: string
          start_at: string
          started_at: string | null
          status: string
          total: number
          vehicle_id: string | null
          vehicle_type: string
          year: string
        }
        ComputedFields: never
        Insert: {
          adjustment_total?: number
          brand: string
          code: string
          color?: string
          created_at?: string
          customer_id?: string | null
          customer_name: string
          duration_min: number
          email?: string | null
          end_at: string
          finished_at?: string | null
          id?: string
          model: string
          notes?: string
          phone: string
          plate?: string
          start_at: string
          started_at?: string | null
          status?: string
          total: number
          vehicle_id?: string | null
          vehicle_type: string
          year?: string
        }
        Update: {
          adjustment_total?: number
          brand?: string
          code?: string
          color?: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string
          duration_min?: number
          email?: string | null
          end_at?: string
          finished_at?: string | null
          id?: string
          model?: string
          notes?: string
          phone?: string
          plate?: string
          start_at?: string
          started_at?: string | null
          status?: string
          total?: number
          vehicle_id?: string | null
          vehicle_type?: string
          year?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_dates: {
        Row: {
          date: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          date: string
          id?: string
          reason?: string
        }
        Update: {
          date?: string
          id?: string
          reason?: string
        }
        Relationships: []
      }
      blocked_slots: {
        Row: {
          end_at: string
          id: string
          reason: string
          start_at: string
        }
        ComputedFields: never
        Insert: {
          end_at: string
          id?: string
          reason?: string
          start_at: string
        }
        Update: {
          end_at?: string
          id?: string
          reason?: string
          start_at?: string
        }
        Relationships: []
      }
      business_hours: {
        Row: {
          break_end: string | null
          break_start: string | null
          close_time: string
          is_open: boolean
          open_time: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          break_end?: string | null
          break_start?: string | null
          close_time?: string
          is_open?: boolean
          open_time?: string
          weekday: number
        }
        Update: {
          break_end?: string | null
          break_start?: string | null
          close_time?: string
          is_open?: boolean
          open_time?: string
          weekday?: number
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          phone: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          phone?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          appointment_id: string
          id: string
          method: string
          paid_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          id?: string
          method?: string
          paid_at?: string | null
          status?: string
        }
        Update: {
          appointment_id?: string
          id?: string
          method?: string
          paid_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      price_adjustments: {
        Row: {
          amount: number
          appointment_id: string
          created_at: string
          id: string
          kind: string
          reason: string
          value: number
        }
        ComputedFields: never
        Insert: {
          amount: number
          appointment_id: string
          created_at?: string
          id?: string
          kind: string
          reason: string
          value: number
        }
        Update: {
          amount?: number
          appointment_id?: string
          created_at?: string
          id?: string
          kind?: string
          reason?: string
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "price_adjustments_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
        ]
      }
      services: {
        Row: {
          active: boolean
          category: string
          created_at: string
          description: string
          duration_min: number
          id: string
          image_url: string | null
          is_addon: boolean
          name: string
          price: number
          vehicle_type: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category?: string
          created_at?: string
          description?: string
          duration_min?: number
          id?: string
          image_url?: string | null
          is_addon?: boolean
          name: string
          price?: number
          vehicle_type?: string
          verified?: boolean
        }
        Update: {
          active?: boolean
          category?: string
          created_at?: string
          description?: string
          duration_min?: number
          id?: string
          image_url?: string | null
          is_addon?: boolean
          name?: string
          price?: number
          vehicle_type?: string
          verified?: boolean
        }
        Relationships: []
      }
      status_history: {
        Row: {
          appointment_id: string
          changed_by: string | null
          created_at: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          changed_by?: string | null
          created_at?: string
          id?: string
          status: string
        }
        Update: {
          appointment_id?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "status_history_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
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
      vehicles: {
        Row: {
          brand: string
          color: string
          created_at: string
          customer_id: string
          id: string
          model: string
          plate: string
          vehicle_type: string
          year: string
        }
        ComputedFields: never
        Insert: {
          brand: string
          color?: string
          created_at?: string
          customer_id: string
          id?: string
          model: string
          plate?: string
          vehicle_type: string
          year?: string
        }
        Update: {
          brand?: string
          color?: string
          created_at?: string
          customer_id?: string
          id?: string
          model?: string
          plate?: string
          vehicle_type?: string
          year?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      book_appointment: {
        Args: { p: Json; p_service_ids: string[] }
        Returns: {
          code: string
          id: string
        }[]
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
