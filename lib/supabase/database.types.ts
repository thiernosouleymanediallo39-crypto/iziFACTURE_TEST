export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string;
          actor_id: string | null;
          company_id: string;
          created_at: string;
          id: string;
          invoice_id: string | null;
          metadata: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor_id?: string | null;
          company_id: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          metadata?: NonNullable<Json>;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          company_id?: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          metadata?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "activity_log_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activity_log_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      clients: {
        Row: {
          address: string;
          archived_at: string | null;
          city: string;
          company_id: string;
          contact_name: string | null;
          country: string;
          created_at: string;
          email: string;
          id: string;
          name: string;
          notes: string;
          phone: string;
          tax_id: string;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          archived_at?: string | null;
          city?: string;
          company_id: string;
          contact_name?: string | null;
          country?: string;
          created_at?: string;
          email?: string;
          id?: string;
          name: string;
          notes?: string;
          phone?: string;
          tax_id?: string;
          type?: string;
          updated_at?: string;
        };
        Update: {
          address?: string;
          archived_at?: string | null;
          city?: string;
          company_id?: string;
          contact_name?: string | null;
          country?: string;
          created_at?: string;
          email?: string;
          id?: string;
          name?: string;
          notes?: string;
          phone?: string;
          tax_id?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "clients_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      company_credits: {
        Row: {
          balance: number;
          company_id: string;
          subscription_until: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          balance?: number;
          company_id: string;
          subscription_until?: string | null;
          updated_at?: string;
        };
        Update: {
          balance?: number;
          company_id?: string;
          subscription_until?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_credits_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: true;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      credit_purchases: {
        Row: {
          amount: number;
          company_id: string;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          credits: number;
          currency: string;
          failure_reason: string | null;
          id: string;
          last_checked_at: string | null;
          pack_id: string;
          provider_transaction_id: string | null;
          status: string;
          subscription_days: number | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          company_id: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          credits: number;
          currency?: string;
          failure_reason?: string | null;
          id?: string;
          last_checked_at?: string | null;
          pack_id: string;
          provider_transaction_id?: string | null;
          status?: string;
          subscription_days?: number | null;
          updated_at?: string;
        };
        Update: {
          amount?: number;
          company_id?: string;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          credits?: number;
          currency?: string;
          failure_reason?: string | null;
          id?: string;
          last_checked_at?: string | null;
          pack_id?: string;
          provider_transaction_id?: string | null;
          status?: string;
          subscription_days?: number | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "credit_purchases_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      credit_transactions: {
        Row: {
          amount: number;
          balance_after: number;
          company_id: string;
          created_at: string;
          id: string;
          invoice_id: string | null;
          kind: string;
          purchase_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          balance_after: number;
          company_id: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          kind: string;
          purchase_id?: string | null;
        };
        Update: {
          amount?: number;
          balance_after?: number;
          company_id?: string;
          created_at?: string;
          id?: string;
          invoice_id?: string | null;
          kind?: string;
          purchase_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "credit_transactions_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credit_transactions_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "credit_transactions_purchase_id_fkey";
            columns: ["purchase_id"];
            isOneToOne: false;
            referencedRelation: "credit_purchases";
            referencedColumns: ["id"];
          },
        ];
      };
      companies: {
        Row: {
          address: string;
          bank_details: string;
          city: string;
          country: string;
          created_at: string;
          currency: string;
          default_notes: string;
          default_payment_terms_days: number;
          default_tax_rate: number;
          email: string;
          free_money_number: string;
          id: string;
          invoice_prefix: string;
          legal_form: string;
          logo_path: string | null;
          name: string;
          orange_money_number: string;
          phone: string;
          rccm: string;
          tax_id: string;
          tax_id_label: string;
          updated_at: string;
          wave_number: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          bank_details?: string;
          city?: string;
          country?: string;
          created_at?: string;
          currency?: string;
          default_notes?: string;
          default_payment_terms_days?: number;
          default_tax_rate?: number;
          email?: string;
          free_money_number?: string;
          id?: string;
          invoice_prefix?: string;
          legal_form?: string;
          logo_path?: string | null;
          name?: string;
          orange_money_number?: string;
          phone?: string;
          rccm?: string;
          tax_id?: string;
          tax_id_label?: string;
          updated_at?: string;
          wave_number?: string;
        };
        Update: {
          address?: string;
          bank_details?: string;
          city?: string;
          country?: string;
          created_at?: string;
          currency?: string;
          default_notes?: string;
          default_payment_terms_days?: number;
          default_tax_rate?: number;
          email?: string;
          free_money_number?: string;
          id?: string;
          invoice_prefix?: string;
          legal_form?: string;
          logo_path?: string | null;
          name?: string;
          orange_money_number?: string;
          phone?: string;
          rccm?: string;
          tax_id?: string;
          tax_id_label?: string;
          updated_at?: string;
          wave_number?: string;
        };
        Relationships: [];
      };
      company_members: {
        Row: {
          company_id: string;
          created_at: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          role?: string;
          user_id: string;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "company_members_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_items: {
        Row: {
          company_id: string;
          created_at: string;
          description: string;
          id: string;
          invoice_id: string;
          line_total: number;
          position: number;
          quantity: number;
          unit_price: number;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          created_at?: string;
          description: string;
          id?: string;
          invoice_id: string;
          line_total?: number;
          position?: number;
          quantity: number;
          unit_price: number;
        };
        Update: {
          company_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          invoice_id?: string;
          line_total?: number;
          position?: number;
          quantity?: number;
          unit_price?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_items_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoice_items_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      invoice_sequences: {
        Row: {
          company_id: string;
          last_number: number;
          year: number;
        };
        ComputedFields: never;
        Insert: {
          company_id: string;
          last_number?: number;
          year: number;
        };
        Update: {
          company_id?: string;
          last_number?: number;
          year?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoice_sequences_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      invoices: {
        Row: {
          amount_paid: number;
          cancel_reason: string | null;
          cancelled_at: string | null;
          client_id: string | null;
          client_snapshot: NonNullable<Json>;
          company_id: string;
          company_snapshot: NonNullable<Json>;
          created_at: string;
          created_by: string | null;
          currency: string;
          delivered_at: string | null;
          discount_total: number;
          discount_type: string;
          discount_value: number;
          due_date: string;
          id: string;
          is_delivered: boolean;
          issue_date: string;
          notes: string | null;
          number: string;
          paid_at: string | null;
          public_token: string;
          sent_at: string | null;
          status: string;
          subtotal: number;
          tax_amount: number;
          tax_rate: number;
          total: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_paid?: number;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          client_id?: string | null;
          client_snapshot?: NonNullable<Json>;
          company_id: string;
          company_snapshot?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          delivered_at?: string | null;
          discount_total?: number;
          discount_type?: string;
          discount_value?: number;
          due_date: string;
          id?: string;
          is_delivered?: boolean;
          issue_date: string;
          notes?: string | null;
          number: string;
          paid_at?: string | null;
          public_token?: string;
          sent_at?: string | null;
          status?: string;
          subtotal?: number;
          tax_amount?: number;
          tax_rate?: number;
          total?: number;
          updated_at?: string;
        };
        Update: {
          amount_paid?: number;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          client_id?: string | null;
          client_snapshot?: NonNullable<Json>;
          company_id?: string;
          company_snapshot?: NonNullable<Json>;
          created_at?: string;
          created_by?: string | null;
          currency?: string;
          delivered_at?: string | null;
          discount_total?: number;
          discount_type?: string;
          discount_value?: number;
          due_date?: string;
          id?: string;
          is_delivered?: boolean;
          issue_date?: string;
          notes?: string | null;
          number?: string;
          paid_at?: string | null;
          public_token?: string;
          sent_at?: string | null;
          status?: string;
          subtotal?: number;
          tax_amount?: number;
          tax_rate?: number;
          total?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "clients";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount: number;
          company_id: string;
          created_at: string;
          created_by: string | null;
          id: string;
          invoice_id: string;
          method: string;
          note: string | null;
          paid_on: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          company_id: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id: string;
          method: string;
          note?: string | null;
          paid_on?: string;
        };
        Update: {
          amount?: number;
          company_id?: string;
          created_at?: string;
          created_by?: string | null;
          id?: string;
          invoice_id?: string;
          method?: string;
          note?: string | null;
          paid_on?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_invoice_id_fkey";
            columns: ["invoice_id"];
            isOneToOne: false;
            referencedRelation: "invoices";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          archived_at: string | null;
          company_id: string;
          created_at: string;
          description: string;
          id: string;
          last_used_at: string;
          normalized_description: string;
          unit: string;
          unit_price: number;
          updated_at: string;
          usage_count: number;
        };
        ComputedFields: never;
        Insert: {
          archived_at?: string | null;
          company_id: string;
          created_at?: string;
          description: string;
          id?: string;
          last_used_at?: string;
          normalized_description: string;
          unit?: string;
          unit_price?: number;
          updated_at?: string;
          usage_count?: number;
        };
        Update: {
          archived_at?: string | null;
          company_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          last_used_at?: string;
          normalized_description?: string;
          unit?: string;
          unit_price?: number;
          updated_at?: string;
          usage_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "products_company_id_fkey";
            columns: ["company_id"];
            isOneToOne: false;
            referencedRelation: "companies";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          full_name: string;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          id: string;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      check_recovery_email: {
        Args: { p_email: string };
        Returns: {
          account_exists: boolean;
          email_confirmed: boolean;
        }[];
      };
      complete_credit_purchase: {
        Args: {
          p_provider_transaction_id: string;
          p_purchase_id: string;
        };
        Returns: string;
      };
      create_invoice_with_items: {
        Args: {
          p_client_id: string;
          p_company_id: string;
          p_deposit_amount?: number;
          p_deposit_method?: string | null;
          p_deposit_note?: string | null;
          p_discount_total: number;
          p_discount_type: string;
          p_discount_value: number;
          p_due_date: string;
          p_is_delivered: boolean;
          p_issue_date: string;
          p_items: Json;
          p_notes: string | null;
          p_status: string;
          p_subtotal: number;
          p_tax_amount: number;
          p_tax_rate: number;
          p_total: number;
        };
        Returns: Json;
      };
      dashboard_stats: {
        Args: { p_company_id: string };
        Returns: {
          clients_count: number;
          draft_count: number;
          invoices_count: number;
          overdue_amount: number;
          pending_amount: number;
          total_collected: number;
        }[];
      };
      next_invoice_number: {
        Args: { p_company_id: string; p_year?: number };
        Returns: string;
      };
      update_invoice_with_items: {
        Args: {
          p_client_id: string;
          p_company_id: string;
          p_discount_total: number;
          p_discount_type: string;
          p_discount_value: number;
          p_due_date: string;
          p_invoice_id: string;
          p_is_delivered: boolean;
          p_issue_date: string;
          p_items: Json;
          p_notes: string | null;
          p_status: string;
          p_subtotal: number;
          p_tax_amount: number;
          p_tax_rate: number;
          p_total: number;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
