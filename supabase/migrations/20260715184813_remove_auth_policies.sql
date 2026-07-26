/*
# Remove auth requirement - allow anon access

## Overview
Removes auth-based RLS policies, replaces with anon-accessible policies.
No login screen needed. All data is shared (single-tenant mode).

## Changes
- Drop all existing policies on all tables first
- Drop trigger and functions (user_role, handle_new_user)
- Create new policies allowing anon + authenticated full CRUD
- Remove auth.uid() default from reports.created_by
*/

-- ============================================
-- Drop ALL existing policies first (before functions)
-- ============================================

-- profiles
DROP POLICY IF EXISTS "profiles_select_all" ON profiles;
DROP POLICY IF EXISTS "profiles_update" ON profiles;
DROP POLICY IF EXISTS "profiles_delete_admin" ON profiles;

-- machines
DROP POLICY IF EXISTS "machines_select" ON machines;
DROP POLICY IF EXISTS "machines_insert" ON machines;
DROP POLICY IF EXISTS "machines_update" ON machines;
DROP POLICY IF EXISTS "machines_delete" ON machines;

-- products
DROP POLICY IF EXISTS "products_select" ON products;
DROP POLICY IF EXISTS "products_insert" ON products;
DROP POLICY IF EXISTS "products_update" ON products;
DROP POLICY IF EXISTS "products_delete" ON products;

-- waste_reasons
DROP POLICY IF EXISTS "waste_reasons_select" ON waste_reasons;
DROP POLICY IF EXISTS "waste_reasons_insert" ON waste_reasons;
DROP POLICY IF EXISTS "waste_reasons_update" ON waste_reasons;
DROP POLICY IF EXISTS "waste_reasons_delete" ON waste_reasons;

-- technicians
DROP POLICY IF EXISTS "technicians_select" ON technicians;
DROP POLICY IF EXISTS "technicians_insert" ON technicians;
DROP POLICY IF EXISTS "technicians_update" ON technicians;
DROP POLICY IF EXISTS "technicians_delete" ON technicians;

-- reports
DROP POLICY IF EXISTS "reports_select" ON reports;
DROP POLICY IF EXISTS "reports_insert" ON reports;
DROP POLICY IF EXISTS "reports_update" ON reports;
DROP POLICY IF EXISTS "reports_delete" ON reports;

-- report_products
DROP POLICY IF EXISTS "report_products_select" ON report_products;
DROP POLICY IF EXISTS "report_products_insert" ON report_products;
DROP POLICY IF EXISTS "report_products_update" ON report_products;
DROP POLICY IF EXISTS "report_products_delete" ON report_products;

-- report_waste
DROP POLICY IF EXISTS "report_waste_select" ON report_waste;
DROP POLICY IF EXISTS "report_waste_insert" ON report_waste;
DROP POLICY IF EXISTS "report_waste_update" ON report_waste;
DROP POLICY IF EXISTS "report_waste_delete" ON report_waste;

-- report_sorting
DROP POLICY IF EXISTS "report_sorting_select" ON report_sorting;
DROP POLICY IF EXISTS "report_sorting_insert" ON report_sorting;
DROP POLICY IF EXISTS "report_sorting_update" ON report_sorting;
DROP POLICY IF EXISTS "report_sorting_delete" ON report_sorting;

-- Now safe to drop functions and trigger
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS handle_new_user();
DROP FUNCTION IF EXISTS user_role();

-- Remove auth.uid() default from reports
ALTER TABLE reports ALTER COLUMN created_by DROP DEFAULT;

-- ============================================
-- Create new anon-accessible policies
-- ============================================

-- profiles
CREATE POLICY "profiles_select" ON profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "profiles_insert" ON profiles FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "profiles_delete" ON profiles FOR DELETE TO anon, authenticated USING (true);

-- machines
CREATE POLICY "machines_select" ON machines FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "machines_insert" ON machines FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "machines_update" ON machines FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "machines_delete" ON machines FOR DELETE TO anon, authenticated USING (true);

-- products
CREATE POLICY "products_select" ON products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "products_insert" ON products FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "products_update" ON products FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "products_delete" ON products FOR DELETE TO anon, authenticated USING (true);

-- waste_reasons
CREATE POLICY "waste_reasons_select" ON waste_reasons FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "waste_reasons_insert" ON waste_reasons FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "waste_reasons_update" ON waste_reasons FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "waste_reasons_delete" ON waste_reasons FOR DELETE TO anon, authenticated USING (true);

-- technicians
CREATE POLICY "technicians_select" ON technicians FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "technicians_insert" ON technicians FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "technicians_update" ON technicians FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "technicians_delete" ON technicians FOR DELETE TO anon, authenticated USING (true);

-- reports
CREATE POLICY "reports_select" ON reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "reports_insert" ON reports FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "reports_update" ON reports FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "reports_delete" ON reports FOR DELETE TO anon, authenticated USING (true);

-- report_products
CREATE POLICY "report_products_select" ON report_products FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "report_products_insert" ON report_products FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "report_products_update" ON report_products FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "report_products_delete" ON report_products FOR DELETE TO anon, authenticated USING (true);

-- report_waste
CREATE POLICY "report_waste_select" ON report_waste FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "report_waste_insert" ON report_waste FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "report_waste_update" ON report_waste FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "report_waste_delete" ON report_waste FOR DELETE TO anon, authenticated USING (true);

-- report_sorting
CREATE POLICY "report_sorting_select" ON report_sorting FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "report_sorting_insert" ON report_sorting FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "report_sorting_update" ON report_sorting FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "report_sorting_delete" ON report_sorting FOR DELETE TO anon, authenticated USING (true);
