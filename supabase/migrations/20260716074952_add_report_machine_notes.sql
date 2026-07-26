/*
# Add machine notes per report

## Overview
Adds `report_machine_notes` table to store notes per machine per report.

## New Tables
- `report_machine_notes`: id, report_id, machine_id, note, created_at

## Security
- RLS enabled, anon+authenticated full CRUD
*/

CREATE TABLE IF NOT EXISTS report_machine_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_id uuid NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  machine_id uuid NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now(),
  UNIQUE (report_id, machine_id)
);

ALTER TABLE report_machine_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "report_machine_notes_select" ON report_machine_notes FOR SELECT
  TO anon, authenticated USING (true);
CREATE POLICY "report_machine_notes_insert" ON report_machine_notes FOR INSERT
  TO anon, authenticated WITH CHECK (true);
CREATE POLICY "report_machine_notes_update" ON report_machine_notes FOR UPDATE
  TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "report_machine_notes_delete" ON report_machine_notes FOR DELETE
  TO anon, authenticated USING (true);
