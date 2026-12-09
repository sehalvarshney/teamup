import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export function OAuthCallbackPage() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      const user = await refreshUser();
      if (!active) return;

      if (!user) {
        navigate('/login?oauth_error=auth_failed', { replace: true });
        return;
      }

      toast.success(`Signed in as ${user.name}!`);
      if (user.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else if (user.role === 'ORGANISER') {
        navigate('/organiser/events', { replace: true });
      } else if (!user.onboardingCompleted) {
        navigate('/onboarding', { replace: true });
      } else {
        navigate('/events', { replace: true });
      }
    }

    completeAuth();
    return () => {
      active = false;
    };
  }, [refreshUser, navigate, toast]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface px-4">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-card p-8 text-center space-y-3 max-w-sm w-full">
        <div className="w-10 h-10 border-4 border-coral border-t-transparent rounded-full animate-spin mx-auto" />
        <h1 className="text-lg font-bold text-slate-900">Completing sign-in...</h1>
        <p className="text-xs text-slate-500">Verifying your OAuth session with TeamUp.</p>
      </div>
    </div>
  );
}
