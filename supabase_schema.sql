-- ==============================================================================
-- SKEMA TABEL SUPABASE KASIR POS KANTIN & PORTAL WALI SANTRI
-- Jalankan skrip ini di SQL Editor dashboard Supabase Anda:
-- https://supabase.com/dashboard/project/slwprfyeedbobnppordq/sql
-- ==============================================================================

-- 1. Tabel Santri (pos_students)
CREATE TABLE IF NOT EXISTS public.pos_students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nis VARCHAR(50) UNIQUE NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    class_room VARCHAR(100) NOT NULL,
    dorm_room VARCHAR(100) NOT NULL,
    balance NUMERIC(12, 2) DEFAULT 0 NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'SUSPENDED', 'GRADUATED')),
    photo_url TEXT,
    gender VARCHAR(1) DEFAULT 'L' CHECK (gender IN ('L', 'P')),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Tabel Kartu RFID Santri (pos_cards)
CREATE TABLE IF NOT EXISTS public.pos_cards (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    card_uid VARCHAR(100) UNIQUE NOT NULL,
    student_id UUID NOT NULL REFERENCES public.pos_students(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'ACTIVE' NOT NULL CHECK (status IN ('ACTIVE', 'BLOCKED', 'LOST')),
    daily_spending_limit NUMERIC(12, 2) DEFAULT 25000 NOT NULL,
    last_used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Tabel Transaksi Belanja Jajan POS Kantin (pos_transactions)
CREATE TABLE IF NOT EXISTS public.pos_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.pos_students(id) ON DELETE CASCADE,
    student_name_snapshot VARCHAR(255) NOT NULL,
    total_amount NUMERIC(12, 2) NOT NULL,
    details JSONB NOT NULL DEFAULT '[]'::jsonb,
    invoice_no VARCHAR(100),
    cashier_name VARCHAR(150),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Tabel Mutasi Saldo & Tarik Tunai Uang Saku (pos_balance_ledger)
CREATE TABLE IF NOT EXISTS public.pos_balance_ledger (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.pos_students(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL CHECK (type IN ('TOP_UP', 'WITHDRAWAL')),
    amount NUMERIC(12, 2) NOT NULL,
    balance_before NUMERIC(12, 2) NOT NULL,
    balance_after NUMERIC(12, 2) NOT NULL,
    note TEXT,
    operator_name VARCHAR(150),
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Tabel Catatan Denda Kedisiplinan & Tata Tertib (pos_fines)
CREATE TABLE IF NOT EXISTS public.pos_fines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.pos_students(id) ON DELETE CASCADE,
    penalty_number VARCHAR(100) NOT NULL,
    violation_name_snapshot VARCHAR(255) NOT NULL,
    fine_amount NUMERIC(12, 2) NOT NULL,
    payment_method VARCHAR(20) NOT NULL CHECK (payment_method IN ('POTONG_SALDO', 'TUNAI', 'BELUM_LUNAS')),
    officer_name VARCHAR(150),
    category VARCHAR(50) DEFAULT 'KETERTIBAN',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS) & Berikan Akses Read-Only untuk Public / Anon
ALTER TABLE public.pos_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_balance_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_fines ENABLE ROW LEVEL SECURITY;

-- Kebijakan Read-Only (SELECT) untuk anon / authenticated
CREATE POLICY "Public Read Students" ON public.pos_students FOR SELECT USING (true);
CREATE POLICY "Public Read Cards" ON public.pos_cards FOR SELECT USING (true);
CREATE POLICY "Public Read Transactions" ON public.pos_transactions FOR SELECT USING (true);
CREATE POLICY "Public Read Ledger" ON public.pos_balance_ledger FOR SELECT USING (true);
CREATE POLICY "Public Read Fines" ON public.pos_fines FOR SELECT USING (true);

-- Enable Realtime Replication
ALTER PUBLICATION supabase_realtime ADD TABLE public.pos_students;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pos_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pos_balance_ledger;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pos_fines;

-- ==============================================================================
-- DATA CONTOH AWAL (SEED DATA PESANTREN)
-- ==============================================================================

INSERT INTO public.pos_students (id, nis, full_name, class_room, dorm_room, balance, status, photo_url, gender)
VALUES
    ('a0000000-0000-0000-0000-000000000001', '202409001', 'Ahmad Fauzi Rabbani', 'Kelas 9A - MTs Tahfidz', 'Asrama Al-Ghazali Lt. 2 (Kamar 04)', 42500, 'ACTIVE', 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=200&h=200&fit=crop&crop=faces', 'L'),
    ('a0000000-0000-0000-0000-000000000002', '202409002', 'Fatimah Azzahra', 'Kelas 7B - SMP Islam Putri', 'Asrama Siti Khadijah (Kamar 12)', 12000, 'ACTIVE', 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&h=200&fit=crop&crop=faces', 'P'),
    ('a0000000-0000-0000-0000-000000000003', '202409003', 'Muhammad Ilham Hakim', 'Kelas 8C - MTs Sains', 'Asrama Ibnu Sina (Kamar 08)', 85000, 'ACTIVE', 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces', 'L')
ON CONFLICT (nis) DO NOTHING;

INSERT INTO public.pos_cards (id, card_uid, student_id, status, daily_spending_limit)
VALUES
    ('c0000000-0000-0000-0000-000000000001', '8C4F12A0', 'a0000000-0000-0000-0000-000000000001', 'ACTIVE', 25000),
    ('c0000000-0000-0000-0000-000000000002', '5D9B22E1', 'a0000000-0000-0000-0000-000000000002', 'ACTIVE', 20000),
    ('c0000000-0000-0000-0000-000000000003', 'A1B2C3D4', 'a0000000-0000-0000-0000-000000000003', 'ACTIVE', 30000)
ON CONFLICT (card_uid) DO NOTHING;

INSERT INTO public.pos_transactions (student_id, student_name_snapshot, total_amount, details, invoice_no, cashier_name)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'Ahmad Fauzi Rabbani', 12500, '[{"product_id":"p1","name":"Roti Aoka Cokelat Susu","qty":1,"unit_price":3000,"subtotal":3000},{"product_id":"p2","name":"Ultra Milk Cokelat 200ml","qty":1,"unit_price":6500,"subtotal":6500},{"product_id":"p3","name":"Air Mineral Santri 600ml","qty":1,"unit_price":3000,"subtotal":3000}]'::jsonb, 'TRX-POS/202409/0892', 'Ust. Hasan Basri (Kantin Utama)'),
    ('a0000000-0000-0000-0000-000000000001', 'Ahmad Fauzi Rabbani', 14000, '[{"product_id":"p4","name":"Buku Tulis Sinar Dunia 38 Lbr","qty":2,"unit_price":4500,"subtotal":9000},{"product_id":"p5","name":"Pulpen Standard AE7 Hitam","qty":2,"unit_price":2500,"subtotal":5000}]'::jsonb, 'TRX-POS/202409/0811', 'Kang Dani (Koperasi Santri)'),
    ('a0000000-0000-0000-0000-000000000002', 'Fatimah Azzahra', 9000, '[{"product_id":"p6","name":"Indomilk Kids UHT Vanila","qty":1,"unit_price":5000,"subtotal":5000},{"product_id":"p7","name":"Roti Manis Abon Sapi","qty":1,"unit_price":4000,"subtotal":4000}]'::jsonb, 'TRX-POS/202409/0885', 'Usth. Salma (Kantin Putri)');

INSERT INTO public.pos_balance_ledger (student_id, type, amount, balance_before, balance_after, note, operator_name)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'TOP_UP', 100000, 5000, 105000, 'Top-Up via BSI Virtual Account oleh Wali Santri', 'Sistem Pembayaran Terpadu'),
    ('a0000000-0000-0000-0000-000000000001', 'WITHDRAWAL', 50000, 105000, 55000, 'Tarik Tunai Uang Saku Mingguan di Kantor Bendahara Santri', 'Ust. Zulkifli (Bendahara)'),
    ('a0000000-0000-0000-0000-000000000002', 'TOP_UP', 75000, 3000, 78000, 'Top-Up Tunai di Loket Keuangan Putri oleh Wali Santri', 'Usth. Salma');

INSERT INTO public.pos_fines (student_id, penalty_number, violation_name_snapshot, fine_amount, payment_method, officer_name, category)
VALUES
    ('a0000000-0000-0000-0000-000000000001', 'DND-2024/09/014', 'Terlambat Shalat Berjamaah Subuh di Masjid Jami', 5000, 'POTONG_SALDO', 'Ust. Ahmad Fauzan (Biro Keamanan)', 'IBADAH'),
    ('a0000000-0000-0000-0000-000000000002', 'DND-2024/09/022', 'Terlambat Masuk Halaqah Tahfidz Al-Quran Pagi', 5000, 'POTONG_SALDO', 'Usth. Maryam (Musyrifah)', 'IBADAH');
