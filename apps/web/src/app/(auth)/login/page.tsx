'use client';

import { FormEvent, useState } from 'react';
import axios from 'axios';
import { Eye, EyeOff, Loader2, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../../providers/auth-provider';

function safeLoginError(error: unknown) {
  if (axios.isAxiosError(error) && !error.response) {
    return 'تعذر الاتصال بخدمة AMOS. تحقق من الاتصال ثم حاول مرة أخرى.';
  }
  if (axios.isAxiosError(error) && [401, 400].includes(error.response?.status ?? 0)) {
    return 'تعذر تسجيل الدخول. تحقق من البيانات وحاول مرة أخرى.';
  }
  return 'تعذر إكمال تسجيل الدخول الآن. حاول مرة أخرى بعد قليل.';
}

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [tenantSelection, setTenantSelection] = useState<{ id: string; name: string }[] | null>(null);

  const handleSubmit = async (event: FormEvent, selectedTenantId?: string) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError('');
    try {
      const result = await login(email.trim(), password, selectedTenantId);
      if (result?.requireTenantSelection) setTenantSelection(result.availableTenants);
      else router.push('/dashboard');
    } catch (requestError) {
      setError(safeLoginError(requestError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="amos-auth-page flex min-h-screen items-center justify-center p-4 sm:p-8">
      <section className="amos-dialog w-full max-w-md p-6 shadow-2xl sm:p-8" aria-labelledby="login-title">
        <div className="text-center">
          <span className="amos-icon-tile mx-auto h-12 w-12"><LockKeyhole className="h-5 w-5" /></span>
          <p className="mt-5 text-[10px] font-black uppercase tracking-[0.24em] text-brand-500">AMOS workspace</p>
          <h1 id="login-title" className="amos-heading mt-2 text-2xl font-black">{tenantSelection ? 'اختر مساحة العمل' : 'تسجيل الدخول'}</h1>
          <p className="amos-muted mt-2 text-sm">{tenantSelection ? 'اختر مساحة العمل التي تريد فتحها.' : 'أدخل بيانات حسابك للوصول إلى عمليات متجرك.'}</p>
        </div>

        {tenantSelection ? (
          <div className="mt-7 space-y-2">
            {tenantSelection.map((tenant) => (
              <button key={tenant.id} type="button" onClick={(event) => void handleSubmit(event, tenant.id)} disabled={submitting} className="amos-button-secondary w-full justify-between">
                <span>{tenant.name}</span>{submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-7 space-y-5">
            <label className="amos-label">البريد الإلكتروني
              <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="amos-field mt-2 w-full" dir="ltr" />
            </label>
            <label className="amos-label">كلمة المرور
              <span className="relative mt-2 block">
                <input type={passwordVisible ? 'text' : 'password'} autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="amos-field w-full pe-12" dir="ltr" />
                <button type="button" onClick={() => setPasswordVisible((visible) => !visible)} className="absolute inset-y-0 end-0 grid w-11 place-items-center text-[rgb(var(--amos-foreground-muted))] hover:text-[rgb(var(--amos-foreground))]" aria-label={passwordVisible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} aria-pressed={passwordVisible}>
                  {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
              <button type="button" onClick={() => setPasswordVisible((visible) => !visible)} className="amos-muted mt-2 text-xs font-bold hover:text-brand-600">{passwordVisible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}</button>
            </label>
            {error && <div role="alert" className="border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-200">{error}</div>}
            <button type="submit" disabled={submitting} className="amos-button-primary w-full">{submitting && <Loader2 className="h-4 w-4 animate-spin" />}دخول آمن</button>
          </form>
        )}
      </section>
    </main>
  );
}
