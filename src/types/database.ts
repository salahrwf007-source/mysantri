export interface Student {
  id: string;
  nis: string;
  full_name: string;
  class_room: string;
  dorm_room: string;
  balance: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'GRADUATED';
  photo_url?: string;
  gender?: 'L' | 'P';
}

export interface Card {
  id: string;
  card_uid: string;
  student_id: string;
  status: 'ACTIVE' | 'BLOCKED' | 'LOST';
  daily_spending_limit: number;
  last_used_at?: string;
}

export interface TransactionItem {
  product_id?: string;
  name: string;
  qty: number;
  unit_price: number;
  subtotal: number;
}

export interface Transaction {
  id: string;
  student_id: string;
  student_name_snapshot: string;
  total_amount: number;
  details: TransactionItem[];
  created_at: string;
  invoice_no?: string;
  cashier_name?: string;
}

export interface BalanceLedger {
  id: string;
  student_id: string;
  type: 'TOP_UP' | 'WITHDRAWAL' | 'PURCHASE' | 'FINE_PENALTY';
  amount: number;
  balance_before: number;
  balance_after: number;
  note: string;
  created_at: string;
  operator_name?: string;
}

export interface Fine {
  id: string;
  student_id: string;
  penalty_number: string;
  violation_name_snapshot: string;
  fine_amount: number;
  payment_method: 'POTONG_SALDO' | 'TUNAI' | 'BELUM_LUNAS';
  created_at: string;
  officer_name?: string;
  category?: string;
  description?: string;
  witness_note?: string;
  balance_before?: number;
  balance_after?: number;
  violation_code?: string;
}

export interface ParentUser {
  id: string;
  username: string;
  full_name: string;
  phone_number: string;
  linked_student_ids: string[];
}

export interface RealtimeNotification {
  id: string;
  student_id: string;
  student_name: string;
  type: 'TRANSACTION' | 'TOP_UP' | 'WITHDRAWAL' | 'FINE' | 'LOW_BALANCE';
  title: string;
  message: string;
  amount?: number;
  created_at: string;
  read: boolean;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  isConnected: boolean;
  lastSyncedAt?: string;
}
