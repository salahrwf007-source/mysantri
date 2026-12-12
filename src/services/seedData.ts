import { Student, Card, Transaction, BalanceLedger, Fine, ParentUser } from '../types/database';

// Versi Default Bersih (Kosong)
export const INITIAL_STUDENTS: Student[] = [];
export const INITIAL_CARDS: Card[] = [];
export const INITIAL_TRANSACTIONS: Transaction[] = [];
export const INITIAL_LEDGER: BalanceLedger[] = [];
export const INITIAL_FINES: Fine[] = [];
export const INITIAL_USER: ParentUser | null = null;

// Sampel data resmi pesantren (bisa otomatis diaktivasi jika NIS ini dimasukkan)
export const SAMPLE_STUDENTS: Student[] = [
  {
    id: 'std-001',
    nis: '202409001',
    full_name: 'Ahmad Fauzi Rabbani',
    class_room: 'Kelas 9A - MTs Tahfidz',
    dorm_room: 'Asrama Al-Ghazali Lt. 2 (Kamar 04)',
    balance: 42500,
    status: 'ACTIVE',
    photo_url: '',
    gender: 'L',
  },
  {
    id: 'std-002',
    nis: '202409002',
    full_name: 'Fatimah Azzahra',
    class_room: 'Kelas 7B - SMP Islam Putri',
    dorm_room: 'Asrama Siti Khadijah (Kamar 12)',
    balance: 12000,
    status: 'ACTIVE',
    photo_url: '',
    gender: 'P',
  },
  {
    id: 'std-003',
    nis: '202409003',
    full_name: 'Muhammad Ilham Hakim',
    class_room: 'Kelas 8C - MTs Sains',
    dorm_room: 'Asrama Ibnu Sina (Kamar 08)',
    balance: 85000,
    status: 'ACTIVE',
    photo_url: '',
    gender: 'L',
  },
];

export const SAMPLE_CARDS: Card[] = [
  {
    id: 'crd-001',
    card_uid: '8C4F12A0',
    student_id: 'std-001',
    status: 'ACTIVE',
    daily_spending_limit: 25000,
    last_used_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
  },
  {
    id: 'crd-002',
    card_uid: '5D9B22E1',
    student_id: 'std-002',
    status: 'ACTIVE',
    daily_spending_limit: 20000,
    last_used_at: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  {
    id: 'crd-003',
    card_uid: 'A1B2C3D4',
    student_id: 'std-003',
    status: 'ACTIVE',
    daily_spending_limit: 30000,
  },
];

export const SAMPLE_TRANSACTIONS: Transaction[] = [
  {
    id: 'trx-001',
    student_id: 'std-001',
    student_name_snapshot: 'Ahmad Fauzi Rabbani',
    total_amount: 12500,
    invoice_no: 'TRX-POS/202409/0892',
    cashier_name: 'Ust. Hasan Basri (Kantin Utama)',
    created_at: new Date(Date.now() - 1000 * 60 * 35).toISOString(),
    details: [
      { product_id: 'p1', name: 'Roti Aoka Cokelat Susu', qty: 1, unit_price: 3000, subtotal: 3000 },
      { product_id: 'p2', name: 'Ultra Milk Cokelat 200ml', qty: 1, unit_price: 6500, subtotal: 6500 },
      { product_id: 'p3', name: 'Air Mineral Santri 600ml', qty: 1, unit_price: 3000, subtotal: 3000 },
    ],
  },
  {
    id: 'trx-002',
    student_id: 'std-001',
    student_name_snapshot: 'Ahmad Fauzi Rabbani',
    total_amount: 14000,
    invoice_no: 'TRX-POS/202409/0811',
    cashier_name: 'Kang Dani (Koperasi Santri)',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
    details: [
      { product_id: 'p4', name: 'Buku Tulis Sinar Dunia 38 Lbr', qty: 2, unit_price: 4500, subtotal: 9000 },
      { product_id: 'p5', name: 'Pulpen Standard AE7 Hitam', qty: 2, unit_price: 2500, subtotal: 5000 },
    ],
  },
];

export const SAMPLE_LEDGER: BalanceLedger[] = [
  {
    id: 'ldg-001',
    student_id: 'std-001',
    type: 'TOP_UP',
    amount: 100000,
    balance_before: 5000,
    balance_after: 105000,
    note: 'Top-Up via BSI Virtual Account oleh Wali Santri',
    operator_name: 'Sistem Pembayaran Terpadu',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
  },
  {
    id: 'ldg-002',
    student_id: 'std-001',
    type: 'WITHDRAWAL',
    amount: 50000,
    balance_before: 105000,
    balance_after: 55000,
    note: 'Tarik Tunai Uang Saku Mingguan di Kantor Bendahara Santri',
    operator_name: 'Ust. Zulkifli (Bendahara)',
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
  },
];

export const SAMPLE_FINES: Fine[] = [
  {
    id: 'fine-001',
    student_id: 'std-001',
    penalty_number: 'DND-2024/09/014',
    violation_name_snapshot: 'Terlambat Shalat Berjamaah Subuh di Masjid Jami',
    fine_amount: 5000,
    payment_method: 'POTONG_SALDO',
    officer_name: 'Ust. Ahmad Fauzan (Biro Keamanan)',
    category: 'IBADAH',
    description: 'Terlambat hadir sholat fardhu berjamaah di masjid setelah iqomah dikumandangkan.',
    witness_note: 'Masbuk 1 rakaat',
    balance_before: 50000,
    balance_after: 45000,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 36).toISOString(),
  },
];
