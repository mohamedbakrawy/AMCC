import { useState } from 'react';
import { Factory, Mail, User, AlertCircle, LogIn, UserPlus } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useRouter } from '../lib/router';

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const { navigate } = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    if (mode === 'signin') {
      const { error } = await signIn(email);
      if (error) setError(error);
      else navigate('/dashboard');
    } else {
      if (!fullName.trim()) {
        setError('يرجى إدخال الاسم الكامل');
        setLoading(false);
        return;
      }
      const { error } = await signUp(email, fullName);
      if (error) setError(error);
      else navigate('/dashboard');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-brand-900 via-brand-800 to-brand-950">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/10 backdrop-blur rounded-2xl mb-4">
            <Factory size={36} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white">أسمنت العامرية - قسم التعبئة</h1>
          <p className="text-brand-300 text-sm mt-1">نظام إدارة تقارير التعبئة والهالك</p>
        </div>

        <div className="card p-6">
          <div className="flex gap-2 mb-6 p-1 bg-slate-100 rounded-lg">
            <button
              className={`flex-1 py-2 rounded-md font-semibold text-sm transition-all ${
                mode === 'signin' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
              }`}
              onClick={() => setMode('signin')}
            >
              تسجيل الدخول
            </button>
            <button
              className={`flex-1 py-2 rounded-md font-semibold text-sm transition-all ${
                mode === 'signup' ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-500'
              }`}
              onClick={() => setMode('signup')}
            >
              حساب جديد
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="label">الاسم الكامل</label>
                <div className="relative">
                  <User size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    className="input pr-10"
                    placeholder="أدخل اسمك الكامل"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>
              </div>
            )}
            <div>
              <label className="label">البريد الإلكتروني</label>
              <div className="relative">
                <Mail size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  className="input pr-10"
                  placeholder="example@factory.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  dir="ltr"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-danger-50 border border-danger-200 text-danger-700 px-3 py-2.5 rounded-lg text-sm">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {mode === 'signin' ? (
                <>
                  <LogIn size={18} />
                  تسجيل الدخول
                </>
              ) : (
                <>
                  <UserPlus size={18} />
                  إنشاء حساب
                </>
              )}
            </button>
          </form>

          <p className="text-xs text-slate-400 text-center mt-4">
            يتم تسجيل الحسابات الجديدة كفنيين. يمكن لمدير النظام تغيير الصلاحيات لاحقاً.
          </p>
        </div>
      </div>
    </div>
  );
}
