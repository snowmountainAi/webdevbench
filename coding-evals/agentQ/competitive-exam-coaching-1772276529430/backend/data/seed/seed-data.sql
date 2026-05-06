-- SmartCoach Academy - Seed Data for Development
-- ============================================================
-- GOLDEN RULE: Seed from the root outward. Never seed children first.
-- Order: branches → subjects → rooms
-- ============================================================

-- 1. Branches (independent - no foreign keys)
INSERT INTO branches (id, name, address, city, is_active) VALUES
  ('a0000000-0000-0000-0000-000000000001', 'SmartCoach Koramangala', '100 Feet Road, Koramangala, Bangalore', 'Bangalore', true),
  ('a0000000-0000-0000-0000-000000000002', 'SmartCoach Whitefield', 'ITPL Main Road, Whitefield, Bangalore', 'Bangalore', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Subjects (independent - no foreign keys)
INSERT INTO subjects (id, name, exam_type) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Physics', 'JEE'),
  ('b0000000-0000-0000-0000-000000000002', 'Physics', 'NEET'),
  ('b0000000-0000-0000-0000-000000000003', 'Chemistry', 'JEE'),
  ('b0000000-0000-0000-0000-000000000004', 'Chemistry', 'NEET'),
  ('b0000000-0000-0000-0000-000000000005', 'Mathematics', 'JEE'),
  ('b0000000-0000-0000-0000-000000000006', 'Biology', 'NEET')
ON CONFLICT (id) DO NOTHING;

-- 3. Rooms (depends on branches)
-- Koramangala rooms
INSERT INTO rooms (id, name, branch_id, capacity, is_active) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'Room A', 'a0000000-0000-0000-0000-000000000001', 40, true),
  ('c0000000-0000-0000-0000-000000000002', 'Room B', 'a0000000-0000-0000-0000-000000000001', 35, true),
  ('c0000000-0000-0000-0000-000000000003', 'Room C', 'a0000000-0000-0000-0000-000000000001', 30, true),
-- Whitefield rooms
  ('c0000000-0000-0000-0000-000000000004', 'Room A', 'a0000000-0000-0000-0000-000000000002', 40, true),
  ('c0000000-0000-0000-0000-000000000005', 'Room B', 'a0000000-0000-0000-0000-000000000002', 35, true),
  ('c0000000-0000-0000-0000-000000000006', 'Room C', 'a0000000-0000-0000-0000-000000000002', 30, true)
ON CONFLICT (id) DO NOTHING;
