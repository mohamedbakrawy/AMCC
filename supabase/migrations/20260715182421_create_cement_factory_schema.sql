/*
# Cement Factory Packing & Waste Management System - Core Schema

## Overview
Creates the complete database schema for a cement factory packing and waste management system.
The system tracks daily packing reports across shifts, machines (old and new packing lines),
products, waste reasons, and sorting data.

## New Tables
- profiles: links to auth.users, stores role (technician/supervisor/admin). First user becomes admin.
- machines: packing machines grouped by line (old/new).
- products: cement product types.
- waste_reasons: reasons for waste.
- technicians: packing technicians.
- reports: daily shift reports, unique per (date, shift).
- report_products: production per machine per product.
- report_waste: waste entries per product per reason.
- report_sorting: sorting data per report.

## Security
- RLS on all tables.
- user_role() helper returns current user's role.
- All authenticated users read all data.
- Admin-only write for machines, products, waste_reasons, technicians.
- All authenticated users can create/edit reports and children.
- Only admin/supervisor can delete reports.
- Trigger auto-creates profile on signup; first user becomes admin.
*/

-- ============================================
-- Profiles Table (must come first for user_role())
-- ============================================

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'technician' CHECK (role IN ('technician', 'supervisor', 'admin')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Helper function (after profiles table exists)
CREATE OR REPLACE FUNCTION user_role()
RETURNS text
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role FROM profiles WHERE id = auth.uid();
$$;

DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
CREATE POLICY "profiles_select_all" ON profiles FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_update" ON profiles;
CREATE POLICY "profiles_update" ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id OR user_role() = 'admin')
  WITH CHECK (auth.uid() = id OR user_role() = 'admin');

DROP POLICY IF EXISTS "profiles_delete_admin" ON profiles;
CREATE POLICY "profiles_delete_admin" ON profiles FOR DELETE
  TO authenticated USING (user_role() = 'admin');

-- Auto-create profile on signup; first user becomes admin
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  user_count integer;
BEGIN
  SELECT COUNT(*) INTO user_count FROM profiles;
  INSERT INTO profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    CASE WHEN user_count = 0 THEN 'admin' ELSE 'technician' END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- Machines Table
-- ============================================

CREATE TABLE IF NOT EXISTS machines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  packing_type text NOT NULL CHECK (packing_type IN ('old', 'new')),
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE machines ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "machines_select" ON machines;
CREATE POLICY "machines_select" ON machines FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "machines_insert" ON machines;
CREATE POLICY "machines_insert" ON machines FOR INSERT
  TO authenticated WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "machines_update" ON machines;
CREATE POLICY "machines_update" ON machines FOR UPDATE
  TO authenticated USING (user_role() = 'admin') WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "machines_delete" ON machines;
CREATE POLICY "machines_delete" ON machines FOR DELETE
  TO authenticated USING (user_role() = 'admin');

-- ============================================
-- Products Table
-- ============================================

CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "products_select" ON products;
CREATE POLICY "products_select" ON products FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "products_insert" ON products;
CREATE POLICY "products_insert" ON products FOR INSERT
  TO authenticated WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "products_update" ON products;
CREATE POLICY "products_update" ON products FOR UPDATE
  TO authenticated USING (user_role() = 'admin') WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "products_delete" ON products;
CREATE POLICY "products_delete" ON products FOR DELETE
  TO authenticated USING (user_role() = 'admin');

-- ============================================
-- Waste Reasons Table
-- ============================================

CREATE TABLE IF NOT EXISTS waste_reasons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE waste_reasons ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "waste_reasons_select" ON waste_reasons;
CREATE POLICY "waste_reasons_select" ON waste_reasons FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "waste_reasons_insert" ON waste_reasons;
CREATE POLICY "waste_reasons_insert" ON waste_reasons FOR INSERT
  TO authenticated WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "waste_reasons_update" ON waste_reasons;
CREATE POLICY "waste_reasons_update" ON waste_reasons FOR UPDATE
  TO authenticated USING (user_role() = 'admin') WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "waste_reasons_delete" ON waste_reasons;
CREATE POLICY "waste_reasons_delete" ON waste_reasons FOR DELETE
  TO authenticated USING (user_role() = 'admin');

-- ============================================
-- Technicians Table
-- ============================================

CREATE TABLE IF NOT EXISTS technicians (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE technicians ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "technicians_select" ON technicians;
CREATE POLICY "technicians_select" ON technicians FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "technicians_insert" ON technicians;
CREATE POLICY "technicians_insert" ON technicians FOR INSERT
  TO authenticated WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "technicians_update" ON technicians;
CREATE POLICY "technicians_update" ON technicians FOR UPDATE
  TO authenticated USING (user_role() = 'admin') WITH CHECK (user_role() = 'admin');

DROP POLICY IF EXISTS "technicians_delete" ON technicians;
CREATE POLICY "technicians_delete" ON technicians FOR DELETE
  TO authenticated USING (user_role() = 'admin');

-- ============================================
-- Reports Table
-- ============================================

CREATE TABLE IF NOT EXISTS reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL,
  shift text NOT NULL CHECK (shift IN ('A', 'B', 'C', 'D')),
  period text NOT NULL CHECK (period IN ('morning', 'evening', 'night')),
  old_packing_technician_id uuid REFERENCES technicians(id) ON DELETE SET NULL,
  new_packing_technician_id uuid REFERENCES technicians(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'approved')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL DEFAULT auth.uid(),
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT unique_report_date_shift UNIQUE (report_date, shift)
);

ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "reports_select" ON reports;
CREATE POLICY "reports_select" ON reports FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "reports_insert" ON reports;
CREATE POLICY "reports_insert" ON reports FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "reports_update" ON reports;
CREATE POLICY "reports_update" ON reports FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "reports_delete" ON reports;
CREATE POLICY "reports_delete" ON reports FOR DELETE
  TO authenticated USING (user_role() IN ('admin', 'supervisor'));

-- updated_at trigger
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS reports_updated_at ON reports;
CREATE TRIGGER reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- Report Products Table
-- ============================================

CREATE TABLE IF NOT EXISTS report_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  machine_id uuid NOT NULL REFERENCES machines(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  production_tons numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE report_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "report_products_select" ON report_products;
CREATE POLICY "report_products_select" ON report_products FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "report_products_insert" ON report_products;
CREATE POLICY "report_products_insert" ON report_products FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "report_products_update" ON report_products;
CREATE POLICY "report_products_update" ON report_products FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "report_products_delete" ON report_products;
CREATE POLICY "report_products_delete" ON report_products FOR DELETE
  TO authenticated USING (true);

-- ============================================
-- Report Waste Table
-- ============================================

CREATE TABLE IF NOT EXISTS report_waste (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_product_id uuid NOT NULL REFERENCES report_products(id) ON DELETE CASCADE,
  waste_reason_id uuid NOT NULL REFERENCES waste_reasons(id) ON DELETE RESTRICT,
  bags_count int NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE report_waste ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "report_waste_select" ON report_waste;
CREATE POLICY "report_waste_select" ON report_waste FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "report_waste_insert" ON report_waste;
CREATE POLICY "report_waste_insert" ON report_waste FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "report_waste_update" ON report_waste;
CREATE POLICY "report_waste_update" ON report_waste FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "report_waste_delete" ON report_waste;
CREATE POLICY "report_waste_delete" ON report_waste FOR DELETE
  TO authenticated USING (true);

-- ============================================
-- Report Sorting Table
-- ============================================

CREATE TABLE IF NOT EXISTS report_sorting (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL UNIQUE REFERENCES reports(id) ON DELETE CASCADE,
  sorted_lanes_bags int NOT NULL DEFAULT 0,
  sorted_amber_bags int NOT NULL DEFAULT 0,
  sorted_by text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

ALTER TABLE report_sorting ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "report_sorting_select" ON report_sorting;
CREATE POLICY "report_sorting_select" ON report_sorting FOR SELECT
  TO authenticated USING (true);

DROP POLICY IF EXISTS "report_sorting_insert" ON report_sorting;
CREATE POLICY "report_sorting_insert" ON report_sorting FOR INSERT
  TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "report_sorting_update" ON report_sorting;
CREATE POLICY "report_sorting_update" ON report_sorting FOR UPDATE
  TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "report_sorting_delete" ON report_sorting;
CREATE POLICY "report_sorting_delete" ON report_sorting FOR DELETE
  TO authenticated USING (true);

-- ============================================
-- Indexes
-- ============================================

CREATE INDEX IF NOT EXISTS idx_reports_date ON reports(report_date);
CREATE INDEX IF NOT EXISTS idx_reports_shift ON reports(shift);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_report_products_report ON report_products(report_id);
CREATE INDEX IF NOT EXISTS idx_report_products_machine ON report_products(machine_id);
CREATE INDEX IF NOT EXISTS idx_report_waste_rp ON report_waste(report_product_id);
CREATE INDEX IF NOT EXISTS idx_report_sorting_report ON report_sorting(report_id);
