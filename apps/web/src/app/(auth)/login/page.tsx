'use client';

import { useState } from 'react';
import { useAuth } from '../../../providers/auth-provider';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  
  const [tenantSelection, setTenantSelection] = useState<{ id: string; name: string }[] | null>(null);

  const handleSubmit = async (e: React.FormEvent, selectedTenantId?: string) => {
    e.preventDefault();
    setError('');
    try {
      const res = await login(email, password, selectedTenantId);
      if (res?.requireTenantSelection) {
        setTenantSelection(res.availableTenants);
      } else {
        router.push('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed');
    }
  };

  if (tenantSelection) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="w-full max-w-md space-y-8 rounded-lg bg-white p-8 shadow-md">
          <h2 className="text-center text-3xl font-bold">Select Your Workspace</h2>
          <div className="space-y-4">
            {tenantSelection.map(t => (
              <button
                key={t.id}
                onClick={(e) => handleSubmit(e, t.id)}
                className="w-full rounded bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
              >
                {t.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50">
      <div className="w-full max-w-md space-y-8 rounded-lg bg-white p-8 shadow-md">
        <h2 className="text-center text-3xl font-bold">Sign in to AMOS</h2>
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-md border p-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-md border p-2"
            />
          </div>
          {error && <div className="text-red-500">{error}</div>}
          <button type="submit" className="w-full rounded bg-indigo-600 p-2 text-white hover:bg-indigo-700">
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
