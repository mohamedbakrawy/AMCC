/*
# Seed Initial Data

## Overview
Inserts the default machines, products, waste reasons, and technicians
for the cement factory packing system.

## Data
1. Machines (old packing): ماكينة 1-6
2. Machines (new packing): ماكينة 11, 21, 31
3. Products: برج, صرح, دلتا, سي ووتر, عادي, حجر, عمران
4. Waste reasons: عيب صناعة, قطع لحام
5. Technicians: (none by default — admin adds them)

## Notes
- Uses ON CONFLICT DO NOTHING to be idempotent.
*/

INSERT INTO machines (name, packing_type, sort_order) VALUES
  ('ماكينة 1', 'old', 1),
  ('ماكينة 2', 'old', 2),
  ('ماكينة 3', 'old', 3),
  ('ماكينة 4', 'old', 4),
  ('ماكينة 5', 'old', 5),
  ('ماكينة 6', 'old', 6),
  ('ماكينة 11', 'new', 1),
  ('ماكينة 21', 'new', 2),
  ('ماكينة 31', 'new', 3)
ON CONFLICT DO NOTHING;

INSERT INTO products (name, sort_order) VALUES
  ('برج', 1),
  ('صرح', 2),
  ('دلتا', 3),
  ('سي ووتر', 4),
  ('عادي', 5),
  ('حجر', 6),
  ('عمران', 7)
ON CONFLICT DO NOTHING;

INSERT INTO waste_reasons (name) VALUES
  ('عيب صناعة'),
  ('قطع لحام')
ON CONFLICT DO NOTHING;
