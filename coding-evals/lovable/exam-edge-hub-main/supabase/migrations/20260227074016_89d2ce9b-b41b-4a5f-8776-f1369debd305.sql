
-- 1. ENUMS
CREATE TYPE public.app_role AS ENUM ('admin', 'teacher', 'student', 'parent');
CREATE TYPE public.batch_type AS ENUM ('JEE', 'NEET');
CREATE TYPE public.fee_status AS ENUM ('paid', 'pending', 'overdue');
CREATE TYPE public.language_pref AS ENUM ('en', 'hi');

-- 2. USER ROLES TABLE (must exist before function)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. SECURITY DEFINER FUNCTIONS
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role public.app_role)
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id UUID)
RETURNS public.app_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT role FROM public.user_roles WHERE user_id = _user_id LIMIT 1
$$;

-- RLS for user_roles
CREATE POLICY "Users can view own role" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins can manage roles" ON public.user_roles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 4. PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  language_pref public.language_pref NOT NULL DEFAULT 'en',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins can manage profiles" ON public.profiles FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Teachers can view profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'teacher'));
CREATE POLICY "Parents can view profiles" ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'parent'));

-- 5. BRANCHES
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Branches viewable by authenticated" ON public.branches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage branches" ON public.branches FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 6. BATCHES
CREATE TABLE public.batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  batch_type public.batch_type NOT NULL,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Batches viewable by authenticated" ON public.batches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage batches" ON public.batches FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 7. TEACHER ASSIGNMENTS
CREATE TABLE public.teacher_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(teacher_id, batch_id, subject)
);
ALTER TABLE public.teacher_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Teachers see own assignments" ON public.teacher_assignments FOR SELECT TO authenticated USING (teacher_id = auth.uid());
CREATE POLICY "Admins manage teacher assignments" ON public.teacher_assignments FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 8. STUDENT ENROLLMENTS
CREATE TABLE public.student_enrollments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES public.branches(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id)
);
ALTER TABLE public.student_enrollments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see own enrollment" ON public.student_enrollments FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Teachers see batch enrollments" ON public.student_enrollments FOR SELECT TO authenticated 
  USING (EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.batch_id = student_enrollments.batch_id));
CREATE POLICY "Admins manage enrollments" ON public.student_enrollments FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 9. PARENT-STUDENT LINKS
CREATE TABLE public.parent_student_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(parent_id, student_id)
);
ALTER TABLE public.parent_student_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Parents see own links" ON public.parent_student_links FOR SELECT TO authenticated USING (parent_id = auth.uid());
CREATE POLICY "Admins manage parent links" ON public.parent_student_links FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Parents see child enrollment" ON public.student_enrollments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.parent_student_links psl WHERE psl.parent_id = auth.uid() AND psl.student_id = student_enrollments.student_id));

-- 10. ATTENDANCE
CREATE TABLE public.attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  present BOOLEAN NOT NULL DEFAULT false,
  marked_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, date)
);
ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see own attendance" ON public.attendance FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Parents see child attendance" ON public.attendance FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.parent_student_links psl WHERE psl.parent_id = auth.uid() AND psl.student_id = attendance.student_id));
CREATE POLICY "Teachers manage batch attendance" ON public.attendance FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.batch_id = attendance.batch_id));
CREATE POLICY "Admins manage attendance" ON public.attendance FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 11. ASSIGNMENTS
CREATE TABLE public.assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id UUID NOT NULL REFERENCES auth.users(id),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  file_url TEXT,
  due_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see batch assignments" ON public.assignments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.student_enrollments se WHERE se.student_id = auth.uid() AND se.batch_id = assignments.batch_id));
CREATE POLICY "Parents see child assignments" ON public.assignments FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.parent_student_links psl JOIN public.student_enrollments se ON se.student_id = psl.student_id
    WHERE psl.parent_id = auth.uid() AND se.batch_id = assignments.batch_id
  ));
CREATE POLICY "Teachers manage own assignments" ON public.assignments FOR ALL TO authenticated USING (teacher_id = auth.uid());
CREATE POLICY "Admins manage assignments" ON public.assignments FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 12. SUBMISSIONS
CREATE TABLE public.submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id),
  file_url TEXT NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(assignment_id, student_id)
);
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see own submissions" ON public.submissions FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Students create submissions" ON public.submissions FOR INSERT TO authenticated WITH CHECK (student_id = auth.uid());
CREATE POLICY "Teachers see batch submissions" ON public.submissions FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.assignments a JOIN public.teacher_assignments ta ON ta.batch_id = a.batch_id AND ta.teacher_id = auth.uid()
    WHERE a.id = submissions.assignment_id
  ));
CREATE POLICY "Parents see child submissions" ON public.submissions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.parent_student_links psl WHERE psl.parent_id = auth.uid() AND psl.student_id = submissions.student_id));
CREATE POLICY "Admins manage submissions" ON public.submissions FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 13. TESTS
CREATE TABLE public.tests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  total_marks INTEGER NOT NULL,
  test_date DATE NOT NULL,
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tests viewable by batch students" ON public.tests FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.student_enrollments se WHERE se.student_id = auth.uid() AND se.batch_id = tests.batch_id));
CREATE POLICY "Tests viewable by parents" ON public.tests FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.parent_student_links psl JOIN public.student_enrollments se ON se.student_id = psl.student_id
    WHERE psl.parent_id = auth.uid() AND se.batch_id = tests.batch_id
  ));
CREATE POLICY "Teachers manage batch tests" ON public.tests FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.batch_id = tests.batch_id));
CREATE POLICY "Admins manage tests" ON public.tests FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 14. TEST SCORES
CREATE TABLE public.test_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id UUID NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id),
  score INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(test_id, student_id)
);
ALTER TABLE public.test_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see own scores" ON public.test_scores FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Parents see child scores" ON public.test_scores FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.parent_student_links psl WHERE psl.parent_id = auth.uid() AND psl.student_id = test_scores.student_id));
CREATE POLICY "Teachers manage batch scores" ON public.test_scores FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.tests t JOIN public.teacher_assignments ta ON ta.batch_id = t.batch_id AND ta.teacher_id = auth.uid()
    WHERE t.id = test_scores.test_id
  ));
CREATE POLICY "Admins manage scores" ON public.test_scores FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "All can view scores for leaderboard" ON public.test_scores FOR SELECT TO authenticated USING (true);

-- 15. Q&A FORUM
CREATE TABLE public.doubt_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.doubt_threads ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students and teachers see batch doubts" ON public.doubt_threads FOR SELECT TO authenticated
  USING (
    (public.has_role(auth.uid(), 'student') AND EXISTS (SELECT 1 FROM public.student_enrollments se WHERE se.student_id = auth.uid() AND se.batch_id = doubt_threads.batch_id))
    OR (public.has_role(auth.uid(), 'teacher') AND EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.batch_id = doubt_threads.batch_id))
    OR public.has_role(auth.uid(), 'admin')
  );
CREATE POLICY "Students create doubts" ON public.doubt_threads FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'student') AND author_id = auth.uid());
CREATE POLICY "Admins manage doubts" ON public.doubt_threads FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.doubt_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.doubt_threads(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.doubt_replies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Thread participants see replies" ON public.doubt_replies FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.doubt_threads dt WHERE dt.id = doubt_replies.thread_id
    AND (
      (public.has_role(auth.uid(), 'student') AND EXISTS (SELECT 1 FROM public.student_enrollments se WHERE se.student_id = auth.uid() AND se.batch_id = dt.batch_id))
      OR (public.has_role(auth.uid(), 'teacher') AND EXISTS (SELECT 1 FROM public.teacher_assignments ta WHERE ta.teacher_id = auth.uid() AND ta.batch_id = dt.batch_id))
      OR public.has_role(auth.uid(), 'admin')
    )
  ));
CREATE POLICY "Students and teachers reply" ON public.doubt_replies FOR INSERT TO authenticated
  WITH CHECK (author_id = auth.uid() AND (public.has_role(auth.uid(), 'student') OR public.has_role(auth.uid(), 'teacher')));
CREATE POLICY "Admins manage replies" ON public.doubt_replies FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 16. FEE PAYMENTS
CREATE TABLE public.fee_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES auth.users(id),
  month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INTEGER NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  status public.fee_status NOT NULL DEFAULT 'pending',
  paid_at TIMESTAMPTZ,
  marked_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(student_id, month, year)
);
ALTER TABLE public.fee_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students see own fees" ON public.fee_payments FOR SELECT TO authenticated USING (student_id = auth.uid());
CREATE POLICY "Parents see child fees" ON public.fee_payments FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.parent_student_links psl WHERE psl.parent_id = auth.uid() AND psl.student_id = fee_payments.student_id));
CREATE POLICY "Admins manage fees" ON public.fee_payments FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 17. ANNOUNCEMENTS
CREATE TABLE public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  branch_id UUID REFERENCES public.branches(id),
  batch_id UUID REFERENCES public.batches(id),
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Announcements viewable by authenticated" ON public.announcements FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage announcements" ON public.announcements FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 18. NOTIFICATIONS
CREATE TABLE public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  read BOOLEAN NOT NULL DEFAULT false,
  type TEXT NOT NULL DEFAULT 'general',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users see own notifications" ON public.notifications FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Users update own notifications" ON public.notifications FOR UPDATE TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Admins manage notifications" ON public.notifications FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- 19. HELPERS
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 20. AUTO-CREATE PROFILE ON SIGNUP
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email), NEW.email);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 21. SEED BRANCHES
INSERT INTO public.branches (name) VALUES ('Kothrud'), ('Hinjewadi'), ('Wakad');

-- 22. STORAGE
INSERT INTO storage.buckets (id, name, public) VALUES ('assignments', 'assignments', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('submissions', 'submissions', false);

CREATE POLICY "Anyone can view assignment files" ON storage.objects FOR SELECT USING (bucket_id = 'assignments');
CREATE POLICY "Teachers upload assignments" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'assignments' AND public.has_role(auth.uid(), 'teacher'));
CREATE POLICY "Admins upload assignments" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'assignments' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Students upload submissions" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'submissions' AND public.has_role(auth.uid(), 'student'));
CREATE POLICY "Students view own submissions" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'submissions' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Teachers view submissions" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'submissions' AND public.has_role(auth.uid(), 'teacher'));
CREATE POLICY "Admins manage storage" ON storage.objects FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));
