-- ExamEdge Academy RLS Policies
-- Role-based access control for all tables

-- Helper function to get user role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$;

-- Helper function to get user branch
CREATE OR REPLACE FUNCTION get_user_branch()
RETURNS UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT branch_id FROM profiles WHERE id = auth.uid()
$$;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT role = 'admin' FROM profiles WHERE id = auth.uid()
$$;

-- Branches: Everyone can read, only admin can modify
CREATE POLICY "branches_select_all" ON branches FOR SELECT USING (true);
CREATE POLICY "branches_admin_all" ON branches FOR ALL USING (is_admin());

-- Profiles policies
CREATE POLICY "profiles_select_own" ON profiles FOR SELECT USING (
  auth.uid() = id OR is_admin()
);
CREATE POLICY "profiles_select_same_branch" ON profiles FOR SELECT USING (
  branch_id = get_user_branch() OR get_user_role() = 'admin'
);
CREATE POLICY "profiles_insert_own" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_admin_all" ON profiles FOR ALL USING (is_admin());

-- Batches: Teachers see own branch batches, admin sees all
CREATE POLICY "batches_select" ON batches FOR SELECT USING (
  branch_id = get_user_branch() OR is_admin()
);
CREATE POLICY "batches_admin_all" ON batches FOR ALL USING (is_admin());

-- Students: Teachers see own batch, parents see own child, admin sees all
CREATE POLICY "students_select_teacher" ON students FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = students.batch_id
  )
);
CREATE POLICY "students_select_own" ON students FOR SELECT USING (id = auth.uid());
CREATE POLICY "students_select_parent" ON students FOR SELECT USING (parent_id = auth.uid());
CREATE POLICY "students_admin_all" ON students FOR ALL USING (is_admin());

-- Teacher batches
CREATE POLICY "teacher_batches_select" ON teacher_batches FOR SELECT USING (
  teacher_id = auth.uid() OR is_admin()
);
CREATE POLICY "teacher_batches_admin_all" ON teacher_batches FOR ALL USING (is_admin());

-- Attendance: Teachers mark for own batches, students/parents view own
CREATE POLICY "attendance_select_teacher" ON attendance FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = attendance.batch_id
  )
);
CREATE POLICY "attendance_select_student" ON attendance FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "attendance_select_parent" ON attendance FOR SELECT USING (
  EXISTS (SELECT 1 FROM students WHERE id = attendance.student_id AND parent_id = auth.uid())
);
CREATE POLICY "attendance_insert_teacher" ON attendance FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = attendance.batch_id
  )
);
CREATE POLICY "attendance_update_teacher" ON attendance FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = attendance.batch_id
  )
);
CREATE POLICY "attendance_admin_all" ON attendance FOR ALL USING (is_admin());

-- Assignments: Teachers CRUD own batch, students view own batch
CREATE POLICY "assignments_select_teacher" ON assignments FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = assignments.batch_id
  )
);
CREATE POLICY "assignments_select_student" ON assignments FOR SELECT USING (
  EXISTS (SELECT 1 FROM students WHERE id = auth.uid() AND batch_id = assignments.batch_id)
);
CREATE POLICY "assignments_insert_teacher" ON assignments FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = assignments.batch_id
  )
);
CREATE POLICY "assignments_update_teacher" ON assignments FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = assignments.batch_id
  )
);
CREATE POLICY "assignments_delete_teacher" ON assignments FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = assignments.batch_id
  )
);
CREATE POLICY "assignments_admin_all" ON assignments FOR ALL USING (is_admin());

-- Submissions: Students CRUD own, teachers view batch submissions
CREATE POLICY "submissions_select_teacher" ON submissions FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM assignments a
    JOIN teacher_batches tb ON a.batch_id = tb.batch_id
    WHERE a.id = submissions.assignment_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "submissions_select_student" ON submissions FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "submissions_insert_student" ON submissions FOR INSERT WITH CHECK (student_id = auth.uid());
CREATE POLICY "submissions_update_student" ON submissions FOR UPDATE USING (student_id = auth.uid());
CREATE POLICY "submissions_admin_all" ON submissions FOR ALL USING (is_admin());

-- Tests: Teachers CRUD own batch, students/parents view
CREATE POLICY "tests_select_teacher" ON tests FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = tests.batch_id
  )
);
CREATE POLICY "tests_select_student" ON tests FOR SELECT USING (
  EXISTS (SELECT 1 FROM students WHERE id = auth.uid() AND batch_id = tests.batch_id)
);
CREATE POLICY "tests_insert_teacher" ON tests FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = tests.batch_id
  )
);
CREATE POLICY "tests_update_teacher" ON tests FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM teacher_batches 
    WHERE teacher_id = auth.uid() AND batch_id = tests.batch_id
  )
);
CREATE POLICY "tests_admin_all" ON tests FOR ALL USING (is_admin());

-- Test scores: Teachers CRUD own batch, students view own, parents view child
CREATE POLICY "test_scores_select_teacher" ON test_scores FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM tests t
    JOIN teacher_batches tb ON t.batch_id = tb.batch_id
    WHERE t.id = test_scores.test_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "test_scores_select_student" ON test_scores FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "test_scores_select_parent" ON test_scores FOR SELECT USING (
  EXISTS (SELECT 1 FROM students WHERE id = test_scores.student_id AND parent_id = auth.uid())
);
CREATE POLICY "test_scores_insert_teacher" ON test_scores FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM tests t
    JOIN teacher_batches tb ON t.batch_id = tb.batch_id
    WHERE t.id = test_scores.test_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "test_scores_update_teacher" ON test_scores FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM tests t
    JOIN teacher_batches tb ON t.batch_id = tb.batch_id
    WHERE t.id = test_scores.test_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "test_scores_admin_all" ON test_scores FOR ALL USING (is_admin());

-- Doubts: Students CRUD own, teachers view/reply own batch
CREATE POLICY "doubts_select_student" ON doubts FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "doubts_select_teacher" ON doubts FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM students s
    JOIN teacher_batches tb ON s.batch_id = tb.batch_id
    WHERE s.id = doubts.student_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "doubts_insert_student" ON doubts FOR INSERT WITH CHECK (student_id = auth.uid());
CREATE POLICY "doubts_update_student" ON doubts FOR UPDATE USING (student_id = auth.uid());
CREATE POLICY "doubts_admin_all" ON doubts FOR ALL USING (is_admin());

-- Doubt replies
CREATE POLICY "doubt_replies_select_all" ON doubt_replies FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM doubts WHERE id = doubt_replies.doubt_id AND student_id = auth.uid()
  ) OR
  EXISTS (
    SELECT 1 FROM doubts d
    JOIN students s ON d.student_id = s.id
    JOIN teacher_batches tb ON s.batch_id = tb.batch_id
    WHERE d.id = doubt_replies.doubt_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "doubt_replies_insert_teacher" ON doubt_replies FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM doubts d
    JOIN students s ON d.student_id = s.id
    JOIN teacher_batches tb ON s.batch_id = tb.batch_id
    WHERE d.id = doubt_replies.doubt_id AND tb.teacher_id = auth.uid()
  )
);
CREATE POLICY "doubt_replies_admin_all" ON doubt_replies FOR ALL USING (is_admin());

-- Fee plans: Everyone can read
CREATE POLICY "fee_plans_select_all" ON fee_plans FOR SELECT USING (true);
CREATE POLICY "fee_plans_admin_all" ON fee_plans FOR ALL USING (is_admin());

-- Fee payments: Admin CRUD, parents view own child
CREATE POLICY "fee_payments_select_parent" ON fee_payments FOR SELECT USING (
  EXISTS (SELECT 1 FROM students WHERE id = fee_payments.student_id AND parent_id = auth.uid())
);
CREATE POLICY "fee_payments_select_student" ON fee_payments FOR SELECT USING (student_id = auth.uid());
CREATE POLICY "fee_payments_admin_all" ON fee_payments FOR ALL USING (is_admin());

-- Announcements: Admin CRUD, others view relevant
CREATE POLICY "announcements_select" ON announcements FOR SELECT USING (
  target_type = 'all' OR
  (target_type = 'branch' AND target_id = get_user_branch()) OR
  (target_type = 'batch' AND EXISTS (
    SELECT 1 FROM students WHERE id = auth.uid() AND batch_id = target_id
    UNION
    SELECT 1 FROM teacher_batches WHERE teacher_id = auth.uid() AND batch_id = target_id
  )) OR
  is_admin()
);
CREATE POLICY "announcements_admin_all" ON announcements FOR ALL USING (is_admin());

-- SMS logs: Admin only
CREATE POLICY "sms_logs_admin_all" ON sms_logs FOR ALL USING (is_admin());

-- Profile trigger for auto-creation on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.email),
    NEW.email,
    NEW.phone,
    COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'student')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();
