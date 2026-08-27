'use client';

import { FormEvent, useEffect, useState } from 'react';
import { Loader2, Store, X } from 'lucide-react';
import { toSafeApiError } from '@/lib/safe-api-error';

export interface StoreCreationInput {
  name: string;
  slug: string;
}

function slugFromName(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

export function StoreCreationDialog({ open, isSubmitting, onClose, onCreate }: {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (input: StoreCreationInput) => Promise<void>;
}) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setSlug('');
    setSlugEdited(false);
    setError(null);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSubmitting, onClose, open]);

  if (!open) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    const normalizedName = name.trim();
    const normalizedSlug = slug.trim().toLowerCase();
    if (!normalizedName || !/^[a-z0-9-]+$/.test(normalizedSlug)) {
      setError('أدخل اسمًا ومعرّفًا إنجليزيًا من أحرف صغيرة وأرقام وشرطات.');
      return;
    }
    try {
      await onCreate({ name: normalizedName, slug: normalizedSlug });
    } catch (requestError) {
      const safeError = toSafeApiError(requestError);
      setError(safeError.status === 409
        ? 'معرّف المتجر مستخدم بالفعل. اختر معرّفًا آخر.'
        : 'تعذر إنشاء المتجر. تحقق من البيانات والصلاحيات ثم حاول مرة أخرى.');
    }
  };

  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-surface-950/75 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="create-store-title">
      <button type="button" className="absolute inset-0" onClick={onClose} aria-label="إغلاق إنشاء المتجر" disabled={isSubmitting} />
      <form onSubmit={submit} className="amos-dialog relative z-10 w-full max-w-lg p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex gap-3">
            <span className="amos-icon-tile"><Store className="h-5 w-5" /></span>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.18em] text-brand-500">Merchant setup</p>
              <h2 id="create-store-title" className="amos-heading mt-1 text-xl font-black">إنشاء متجر</h2>
              <p className="amos-muted mt-1 text-sm">سيُنشأ داخل مساحة العمل الحالية وتُمنح عضويتك وصولًا صريحًا إليه.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={isSubmitting} className="amos-icon-button" aria-label="إغلاق"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-6 space-y-4">
          <label className="amos-label">اسم المتجر
            <input value={name} onChange={(event) => { const nextName = event.target.value; setName(nextName); if (!slugEdited) setSlug(slugFromName(nextName)); }} maxLength={100} required autoFocus className="amos-field mt-2 w-full" placeholder="مثال: متجر الأمل" />
          </label>
          <label className="amos-label">المعرّف العام
            <input value={slug} onChange={(event) => { setSlugEdited(true); setSlug(event.target.value.toLowerCase()); }} maxLength={64} pattern="[a-z0-9-]+" required dir="ltr" className="amos-field font-data mt-2 w-full text-left" placeholder="al-amal-store" />
            <span className="amos-muted mt-1.5 block text-xs">أحرف إنجليزية صغيرة وأرقام وشرطات فقط. العملة الافتراضية DZD واللغة ar-DZ.</span>
          </label>
        </div>

        {error && <div role="alert" className="mt-4 border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-600 dark:text-red-200">{error}</div>}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} disabled={isSubmitting} className="amos-button-secondary">إلغاء</button>
          <button type="submit" disabled={isSubmitting} className="amos-button-primary">{isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}إنشاء متجر</button>
        </div>
      </form>
    </div>
  );
}
