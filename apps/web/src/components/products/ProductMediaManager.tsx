'use client';

import Image from 'next/image';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, ImagePlus, Star, Trash2, UploadCloud } from 'lucide-react';
import {
  Product,
  detachProductMedia,
  reorderProductMedia,
  setProductPrimaryMedia,
  uploadProductMedia,
} from '@/lib/api/products';
import { toSafeApiError } from '@/lib/safe-api-error';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

type SafeError = ReturnType<typeof toSafeApiError>;

export function ProductMediaManager({
  storeId,
  product,
  onChanged,
  onError,
  onSuccess,
}: {
  storeId: string;
  product: Product;
  onChanged: () => void;
  onError: (error: SafeError) => void;
  onSuccess: (message: string) => void;
}) {
  const scopeKey = `${storeId}:${product.id}`;
  const activeScope = useRef(scopeKey);
  activeScope.current = scopeKey;
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [altText, setAltText] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const canonicalMediaCount = product.media.filter((item) => item.manageable !== false).length;

  useEffect(() => {
    setFile(null);
    setAltText('');
    setBusy(null);
    if (inputRef.current) inputRef.current.value = '';
  }, [scopeKey]);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setPreviewUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [file]);

  const chooseFile = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null;
    if (!selected) return;
    if (!ALLOWED_TYPES.has(selected.type)) {
      setFile(null);
      event.target.value = '';
      onError({ kind: 'unknown', title: 'نوع الصورة غير مدعوم', message: 'استخدم JPEG أو PNG أو WebP فقط.' });
      return;
    }
    if (selected.size > MAX_IMAGE_BYTES) {
      setFile(null);
      event.target.value = '';
      onError({ kind: 'unknown', title: 'الصورة كبيرة جدًا', message: 'الحد الأقصى لحجم الصورة هو 10MB.' });
      return;
    }
    setFile(selected);
  };

  const upload = async (event: FormEvent) => {
    event.preventDefault();
    if (!file || busy) return;
    const requestedScope = scopeKey;
    setBusy('upload');
    try {
      const uploaded = await uploadProductMedia(storeId, product.id, file, altText);
      if (activeScope.current !== requestedScope) return;
      setFile(null);
      setAltText('');
      if (inputRef.current) inputRef.current.value = '';
      onSuccess(uploaded.isPrimary
        ? 'تم رفع الصورة وربطها بالمنتج وتعيينها كصورة رئيسية.'
        : 'تم رفع الصورة وربطها بالمنتج.');
      onChanged();
    } catch (error) {
      if (activeScope.current === requestedScope) onError(toSafeApiError(error));
    } finally {
      if (activeScope.current === requestedScope) setBusy(null);
    }
  };

  const setPrimary = async (mediaId: string) => {
    if (busy) return;
    const requestedScope = scopeKey;
    setBusy(`primary:${mediaId}`);
    try {
      await setProductPrimaryMedia(storeId, product.id, mediaId);
      if (activeScope.current !== requestedScope) return;
      onSuccess('تم تعيين الصورة الرئيسية.');
      onChanged();
    } catch (error) {
      if (activeScope.current === requestedScope) onError(toSafeApiError(error));
    } finally {
      if (activeScope.current === requestedScope) setBusy(null);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (busy || target < 0 || target >= product.media.length) return;
    const requestedScope = scopeKey;
    const ordered = product.media.map((item) => item.id);
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    setBusy(`order:${product.media[index].id}`);
    try {
      await reorderProductMedia(storeId, product.id, ordered);
      if (activeScope.current !== requestedScope) return;
      onSuccess('تم حفظ ترتيب الصور.');
      onChanged();
    } catch (error) {
      if (activeScope.current === requestedScope) onError(toSafeApiError(error));
    } finally {
      if (activeScope.current === requestedScope) setBusy(null);
    }
  };

  const remove = async (mediaId: string, isPrimary: boolean) => {
    const warning = isPrimary
      ? 'هذه هي الصورة الرئيسية. ستُفصل عن المنتج ولن تُحذف من التخزين، وسيبقى المنتج دون صورة رئيسية حتى تختار أخرى. هل تريد المتابعة؟'
      : 'ستُفصل الصورة عن هذا المنتج دون حذف الأصل من التخزين. هل تريد المتابعة؟';
    if (busy || !window.confirm(warning)) return;
    const requestedScope = scopeKey;
    setBusy(`remove:${mediaId}`);
    try {
      await detachProductMedia(storeId, product.id, mediaId);
      if (activeScope.current !== requestedScope) return;
      onSuccess('تم فصل الصورة عن المنتج بأمان.');
      onChanged();
    } catch (error) {
      if (activeScope.current === requestedScope) onError(toSafeApiError(error));
    } finally {
      if (activeScope.current === requestedScope) setBusy(null);
    }
  };

  return (
    <section className="amos-panel p-4 sm:p-5" aria-labelledby="product-media-title">
      <div className="mb-4">
        <h2 id="product-media-title" className="amos-heading text-sm font-black">الصور</h2>
        <p className="amos-muted mt-1 text-xs">أضف صور المنتج، اختر الصورة الرئيسية، ورتّب المعرض. فصل الصورة لا يحذف ملفها الأصلي.</p>
      </div>

      <form onSubmit={upload} className="grid gap-4 rounded-xl border border-dashed border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))] p-4 lg:grid-cols-[minmax(220px,0.7fr)_minmax(260px,1fr)_auto] lg:items-end">
        <label className="block">
          <span className="mb-2 block text-xs font-black text-[rgb(var(--amos-text))]">إضافة صورة</span>
          <span className="flex min-h-24 cursor-pointer items-center gap-3 rounded-xl border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface))] p-3 transition hover:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500">
            {previewUrl ? (
              <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-[rgb(var(--amos-border))]">
                <Image src={previewUrl} alt="معاينة الصورة قبل الرفع" fill unoptimized sizes="64px" className="object-cover" />
              </span>
            ) : <UploadCloud className="h-7 w-7 shrink-0 text-brand-600 dark:text-brand-300" />}
            <span className="min-w-0 text-xs font-bold text-[rgb(var(--amos-text))]">{file?.name ?? 'اختر JPEG أو PNG أو WebP'}<span className="amos-muted mt-1 block font-normal">حتى 10MB — صورة واحدة في كل عملية</span></span>
            <input ref={inputRef} type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={Boolean(busy)} onChange={chooseFile} />
          </span>
        </label>
        <label className="block">
          <span className="mb-2 block text-xs font-black text-[rgb(var(--amos-text))]">النص البديل <span className="amos-muted font-normal">(اختياري)</span></span>
          <input className="amos-field" value={altText} maxLength={300} disabled={Boolean(busy)} onChange={(event) => setAltText(event.target.value)} placeholder="وصف مختصر يفيد قارئات الشاشة" />
        </label>
        <button type="submit" className="amos-button-primary" disabled={!file || Boolean(busy) || canonicalMediaCount >= 20}>
          <ImagePlus className="h-4 w-4" /> {busy === 'upload' ? 'جاري الرفع…' : 'رفع وربط الصورة'}
        </button>
      </form>

      {product.media.length === 0 ? (
        <div className="mt-4 grid min-h-36 place-items-center rounded-xl border border-dashed border-[rgb(var(--amos-border))] text-center">
          <div><ImagePlus className="mx-auto h-7 w-7 text-[rgb(var(--amos-text-muted))]" /><p className="amos-muted mt-2 text-xs">لا توجد صور مرتبطة بهذا المنتج.</p></div>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {product.media.map((media, index) => (
            <article key={media.id} className="overflow-hidden rounded-xl border border-[rgb(var(--amos-border))] bg-[rgb(var(--amos-surface-elevated))]">
              <div className="relative aspect-square overflow-hidden bg-[rgb(var(--amos-surface))]">
                <Image src={media.url} alt={media.altText} fill sizes="(max-width: 640px) 50vw, 240px" className="object-cover" />
                {media.isPrimary && <span className="absolute start-2 top-2 inline-flex items-center gap-1 rounded-full bg-brand-600 px-2 py-1 text-[10px] font-black text-white"><Star className="h-3 w-3" /> الصورة الرئيسية</span>}
              </div>
              <div className="space-y-2 p-3">
                <p className="truncate text-xs font-bold text-[rgb(var(--amos-text))]" title={media.altText}>{media.altText}</p>
                {media.manageable === false && <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300">صورة قديمة للعرض فقط — ارفع نسخة لإدارتها.</p>}
                <div className="flex flex-wrap gap-1.5">
                  <a href={media.url} target="_blank" rel="noreferrer" className="amos-button-secondary h-8 px-2 text-[10px]"><Eye className="h-3 w-3" /> معاينة</a>
                  {media.manageable !== false && <>
                    {!media.isPrimary && <button type="button" disabled={Boolean(busy)} onClick={() => void setPrimary(media.id)} className="amos-button-secondary h-8 px-2 text-[10px]"><Star className="h-3 w-3" /> تعيين رئيسية</button>}
                    <button type="button" aria-label={`نقل ${media.altText} إلى موضع سابق`} disabled={Boolean(busy) || index === 0} onClick={() => void move(index, -1)} className="amos-button-secondary h-8 px-2 text-[10px]"><ArrowUp className="h-3 w-3" /> سابق</button>
                    <button type="button" aria-label={`نقل ${media.altText} إلى موضع لاحق`} disabled={Boolean(busy) || index === product.media.length - 1} onClick={() => void move(index, 1)} className="amos-button-secondary h-8 px-2 text-[10px]"><ArrowDown className="h-3 w-3" /> لاحق</button>
                    <button type="button" disabled={Boolean(busy)} onClick={() => void remove(media.id, Boolean(media.isPrimary))} className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-300 px-2 text-[10px] font-black text-red-700 transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30"><Trash2 className="h-3 w-3" /> إزالة</button>
                  </>}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="amos-muted mt-3 text-[10px]">{canonicalMediaCount} / 20 صورة مُدارة · لا تُقبل الملفات التنفيذية أو SVG أو الصور المتحركة.</p>
    </section>
  );
}
