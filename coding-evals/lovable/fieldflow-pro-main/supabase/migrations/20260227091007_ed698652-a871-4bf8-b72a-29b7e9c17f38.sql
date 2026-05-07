
-- Fix permissive INSERT policies on audit_log and notifications
DROP POLICY "System inserts audit log" ON public.audit_log;
CREATE POLICY "Authenticated inserts audit log" ON public.audit_log
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

DROP POLICY "System inserts notifications" ON public.notifications;
CREATE POLICY "Authenticated inserts notifications" ON public.notifications
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');
