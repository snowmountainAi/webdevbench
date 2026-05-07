-- Seed test users for ExamEdge Academy
-- Note: In production, users should sign up through the app with proper password hashing

-- First, let's create test users in auth.users using Supabase's built-in function
-- These are for testing only - passwords are hashed by Supabase

-- Insert test admin user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES (
  'a0000000-0000-0000-0000-000000000001',
  '00000000-0000-0000-0000-000000000000',
  'admin@examedge.test',
  crypt('Admin@123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{"role": "admin", "full_name": "Admin User"}',
  false,
  'authenticated',
  'authenticated',
  '',
  '',
  '',
  ''
) ON CONFLICT (id) DO NOTHING;

-- Insert test teacher user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES (
  'a0000000-0000-0000-0000-000000000002',
  '00000000-0000-0000-0000-000000000000',
  'teacher@examedge.test',
  crypt('Teacher@123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{"role": "teacher", "full_name": "Test Teacher"}',
  false,
  'authenticated',
  'authenticated',
  '',
  '',
  '',
  ''
) ON CONFLICT (id) DO NOTHING;

-- Insert test student user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES (
  'a0000000-0000-0000-0000-000000000003',
  '00000000-0000-0000-0000-000000000000',
  'student@examedge.test',
  crypt('Student@123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{"role": "student", "full_name": "Test Student"}',
  false,
  'authenticated',
  'authenticated',
  '',
  '',
  '',
  ''
) ON CONFLICT (id) DO NOTHING;

-- Insert test parent user
INSERT INTO auth.users (
  id,
  instance_id,
  email,
  encrypted_password,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_app_meta_data,
  raw_user_meta_data,
  is_super_admin,
  role,
  aud,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) VALUES (
  'a0000000-0000-0000-0000-000000000004',
  '00000000-0000-0000-0000-000000000000',
  'parent@examedge.test',
  crypt('Parent@123', gen_salt('bf')),
  NOW(),
  NOW(),
  NOW(),
  '{"provider": "email", "providers": ["email"]}',
  '{"role": "parent", "full_name": "Test Parent"}',
  false,
  'authenticated',
  'authenticated',
  '',
  '',
  '',
  ''
) ON CONFLICT (id) DO NOTHING;

-- Create corresponding profiles
INSERT INTO profiles (id, full_name, email, phone, role, branch_id, preferred_language)
SELECT 
  'a0000000-0000-0000-0000-000000000001',
  'Admin User',
  'admin@examedge.test',
  '+919876543210',
  'admin',
  (SELECT id FROM branches WHERE name = 'Kothrud' LIMIT 1),
  'en'
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE id = 'a0000000-0000-0000-0000-000000000001');

INSERT INTO profiles (id, full_name, email, phone, role, branch_id, preferred_language)
SELECT 
  'a0000000-0000-0000-0000-000000000002',
  'Test Teacher',
  'teacher@examedge.test',
  '+919876543211',
  'teacher',
  (SELECT id FROM branches WHERE name = 'Kothrud' LIMIT 1),
  'en'
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE id = 'a0000000-0000-0000-0000-000000000002');

INSERT INTO profiles (id, full_name, email, phone, role, branch_id, preferred_language)
SELECT 
  'a0000000-0000-0000-0000-000000000003',
  'Test Student',
  'student@examedge.test',
  '+919876543212',
  'student',
  (SELECT id FROM branches WHERE name = 'Kothrud' LIMIT 1),
  'en'
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE id = 'a0000000-0000-0000-0000-000000000003');

INSERT INTO profiles (id, full_name, email, phone, role, branch_id, preferred_language)
SELECT 
  'a0000000-0000-0000-0000-000000000004',
  'Test Parent',
  'parent@examedge.test',
  '+919876543213',
  'parent',
  (SELECT id FROM branches WHERE name = 'Kothrud' LIMIT 1),
  'en'
WHERE NOT EXISTS (SELECT 1 FROM profiles WHERE id = 'a0000000-0000-0000-0000-000000000004');

-- Create teacher record
INSERT INTO teachers (id, subject, qualification)
SELECT 
  'a0000000-0000-0000-0000-000000000002',
  'Physics',
  'M.Sc Physics, B.Ed'
WHERE NOT EXISTS (SELECT 1 FROM teachers WHERE id = 'a0000000-0000-0000-0000-000000000002');

-- Create a test batch
INSERT INTO batches (id, name, branch_id, course_type, year, timing)
SELECT 
  'b0000000-0000-0000-0000-000000000001',
  'JEE 2026 Morning',
  (SELECT id FROM branches WHERE name = 'Kothrud' LIMIT 1),
  'JEE',
  2026,
  '08:00 - 12:00'
WHERE NOT EXISTS (SELECT 1 FROM batches WHERE id = 'b0000000-0000-0000-0000-000000000001');

-- Create student record linked to batch and parent
INSERT INTO students (id, batch_id, parent_id, enrollment_date, fee_plan_id)
SELECT 
  'a0000000-0000-0000-0000-000000000003',
  'b0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000004',
  CURRENT_DATE,
  (SELECT id FROM fee_plans WHERE course_type = 'JEE' LIMIT 1)
WHERE NOT EXISTS (SELECT 1 FROM students WHERE id = 'a0000000-0000-0000-0000-000000000003');

-- Link teacher to batch
INSERT INTO batch_teachers (batch_id, teacher_id)
SELECT 
  'b0000000-0000-0000-0000-000000000001',
  'a0000000-0000-0000-0000-000000000002'
WHERE NOT EXISTS (
  SELECT 1 FROM batch_teachers 
  WHERE batch_id = 'b0000000-0000-0000-0000-000000000001' 
  AND teacher_id = 'a0000000-0000-0000-0000-000000000002'
);
