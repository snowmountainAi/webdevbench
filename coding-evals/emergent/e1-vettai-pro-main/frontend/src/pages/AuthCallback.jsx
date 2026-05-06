import React, { useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Shield, Loader2 } from 'lucide-react';

export default function AuthCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const hasProcessed = useRef(false);

  useEffect(() => {
    // Prevent double processing in StrictMode
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    const processAuth = async () => {
      try {
        // Extract session_id from URL fragment
        const hash = window.location.hash;
        const params = new URLSearchParams(hash.substring(1));
        const sessionId = params.get('session_id');

        if (!sessionId) {
          console.error('No session_id found in URL');
          navigate('/');
          return;
        }

        // Exchange session_id for user data
        const user = await login(sessionId);

        // Clear the hash from URL
        window.history.replaceState(null, '', window.location.pathname);

        // Navigate based on user state
        if (user?.workspace_id) {
          navigate('/dashboard', { replace: true, state: { user } });
        } else {
          navigate('/onboarding', { replace: true, state: { user } });
        }
      } catch (error) {
        console.error('Auth callback error:', error);
        navigate('/', { replace: true });
      }
    };

    processAuth();
  }, [login, navigate, location]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="text-center">
        <div className="flex items-center justify-center gap-2 mb-6">
          <Shield className="h-10 w-10 text-slate-900" />
          <span className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>VettAI</span>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Loader2 className="h-6 w-6 animate-spin text-slate-600" />
          <span className="text-slate-600">Authenticating...</span>
        </div>
      </div>
    </div>
  );
}
