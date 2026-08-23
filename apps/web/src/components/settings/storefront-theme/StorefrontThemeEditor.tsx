'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowUp, Eye, Loader2, Plus, Save, Trash2 } from 'lucide-react';
import { useStoreContext } from '@/components/layout/StoreContext';
import { storefrontThemeApi, StorefrontThemeRegistryEntry } from '@/lib/api/storefront-theme';
import { toSafeApiError } from '@/lib/safe-api-error';
import { StorefrontSectionType, StorefrontTheme, StorefrontThemeSection } from '@/types/storefront';

const ADDABLE_TYPES: StorefrontSectionType[] = ['HERO', 'PRODUCT_GRID', 'TEXT', 'BANNER'];
const SECTION_LABELS: Record<StorefrontSectionType, string> = {
  HEADER: 'رأس المتجر', HERO: 'واجهة رئيسية', PRODUCT_GRID: 'شبكة المنتجات',
  TEXT: 'نص تعريفي', BANNER: 'شريط ترويجي', FOOTER: 'تذييل المتجر',
};

function sectionId(type: StorefrontSectionType) {
  const random = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  return `home-${type.toLowerCase().replace('_', '-')}-${random}`.slice(0, 64);
}

function newSection(type: StorefrontSectionType): StorefrontThemeSection {
  const id = sectionId(type);
  if (type === 'HERO') return { id, type, version: 1, enabled: true, settings: { eyebrow: 'عنوان تمهيدي', heading: 'عنوان الواجهة', text: 'اكتب وصفًا موجزًا للمتجر.', imageUrl: null, alignment: 'START' }, blocks: [] };
  if (type === 'PRODUCT_GRID') return { id, type, version: 1, enabled: true, settings: { title: 'المنتجات', eyebrow: 'الكتالوج', limit: 12, showSearch: true, showCategories: true }, blocks: [] };
  if (type === 'TEXT') return { id, type, version: 1, enabled: true, settings: { eyebrow: 'عن المتجر', heading: 'لماذا تختارنا؟', body: 'أضف نصًا واضحًا ومفيدًا.', alignment: 'START' }, blocks: [] };
  return { id, type: 'BANNER', version: 1, enabled: true, settings: { heading: 'رسالة مهمة', text: 'أضف رسالة قصيرة.', imageUrl: null, tone: 'PRIMARY' }, blocks: [] };
}

function SettingInput({ label, value, maxLength, onChange, multiline = false }: {
  label: string; value: string; maxLength: number; onChange: (value: string) => void; multiline?: boolean;
}) {
  const Component = multiline ? 'textarea' : 'input';
  return <label className="block text-sm font-bold text-surface-200">{label}
    <Component
      value={value}
      onChange={(event) => onChange(event.target.value)}
      maxLength={maxLength}
      rows={multiline ? 3 : undefined}
      className="mt-2 w-full border border-surface-700 bg-surface-950 px-3 py-2.5 text-sm text-white outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-400/20"
    />
  </label>;
}

export function StorefrontThemeEditor() {
  const { selectedStore, selectedStoreId, isLoading: storesLoading } = useStoreContext();
  const [theme, setTheme] = useState<StorefrontTheme | null>(null);
  const [registry, setRegistry] = useState<StorefrontThemeRegistryEntry[]>([]);
  const [source, setSource] = useState<'PERSISTED' | 'DEFAULT'>('DEFAULT');
  const [warning, setWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setTheme(null);
    setRegistry([]);
    setMessage(null);
    setError(null);
    setWarning(null);
    if (!selectedStoreId) return () => { active = false; };
    setLoading(true);
    storefrontThemeApi.get(selectedStoreId)
      .then((result) => {
        if (!active) return;
        setTheme(result.theme);
        setRegistry(result.registry);
        setSource(result.source);
        setWarning(result.warning);
      })
      .catch((requestError) => { if (active) setError(toSafeApiError(requestError).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selectedStoreId]);

  const homeSections = theme?.templates.HOME.sections ?? [];
  const addable = useMemo(() => registry.filter((entry) => entry.allowedPages.includes('HOME') && ADDABLE_TYPES.includes(entry.type)), [registry]);

  const updateTokens = (patch: Partial<StorefrontTheme['tokens']>) => {
    setTheme((current) => current ? { ...current, tokens: { ...current.tokens, ...patch } } : current);
  };
  const updateBrand = (key: keyof StorefrontTheme['tokens']['brand'], value: string) => {
    setTheme((current) => current ? { ...current, tokens: { ...current.tokens, brand: { ...current.tokens.brand, [key]: value } } } : current);
  };
  const updateSections = (sections: StorefrontThemeSection[]) => {
    setTheme((current) => current ? { ...current, templates: { ...current.templates, HOME: { sections } } } : current);
  };
  const updateSection = (index: number, patch: Partial<StorefrontThemeSection>) => {
    updateSections(homeSections.map((section, current) => current === index ? { ...section, ...patch } : section));
  };
  const updateSetting = (index: number, key: string, value: string | number | boolean | null) => {
    const section = homeSections[index];
    updateSection(index, { settings: { ...section.settings, [key]: value } });
  };
  const move = (index: number, offset: -1 | 1) => {
    const target = index + offset;
    if (target < 0 || target >= homeSections.length) return;
    const next = [...homeSections];
    [next[index], next[target]] = [next[target], next[index]];
    updateSections(next);
  };

  const save = async () => {
    if (!theme || !selectedStoreId || saving) return;
    setSaving(true); setMessage(null); setError(null);
    try {
      const result = await storefrontThemeApi.save(selectedStoreId, theme);
      setTheme(result.theme); setSource('PERSISTED'); setWarning(null);
      setMessage('تم حفظ المظهر الآمن ونشره على واجهة المتجر.');
    } catch (requestError) {
      setError(toSafeApiError(requestError).message);
    } finally { setSaving(false); }
  };

  if (storesLoading || loading) return <div className="grid min-h-72 place-items-center text-surface-400"><Loader2 className="h-7 w-7 animate-spin" aria-label="جار تحميل مظهر المتجر" /></div>;
  if (!selectedStoreId || !selectedStore) return <div className="border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-100">اختر متجرًا صراحةً من شريط التنقل قبل تعديل واجهته.</div>;
  if (error && !theme) return <div className="border border-red-500/30 bg-red-500/10 p-6 text-sm text-red-100">{error}</div>;
  if (!theme) return null;

  return <div className="space-y-6">
    <div className="flex flex-col gap-4 border border-surface-800 bg-surface-900/70 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-xs font-bold text-brand-300">{source === 'PERSISTED' ? 'مظهر محفوظ · الإصدار 1' : 'المظهر الافتراضي الآمن'}</p><h2 className="mt-1 text-xl font-black text-white">{selectedStore.name}</h2></div>
      <div className="flex flex-wrap gap-2"><Link href={`/store/${selectedStoreId}`} target="_blank" className="inline-flex min-h-10 items-center gap-2 border border-surface-700 px-4 text-sm font-bold text-surface-200 hover:border-brand-400"><Eye className="h-4 w-4" />معاينة المنشور</Link><button type="button" onClick={() => void save()} disabled={saving} className="inline-flex min-h-10 items-center gap-2 bg-brand-500 px-4 text-sm font-black text-surface-950 hover:bg-brand-400 disabled:opacity-50">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}حفظ ونشر</button></div>
    </div>
    {warning && <div className="border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">{warning}</div>}
    {message && <div role="status" className="border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-100">{message}</div>}
    {error && <div role="alert" className="border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-100">{error}</div>}

    <section className="border border-surface-800 bg-surface-900/50 p-5">
      <h2 className="text-lg font-black text-white">رموز المظهر</h2><p className="mt-1 text-sm text-surface-400">ألوان سداسية وخيارات تصميم محددة فقط؛ لا CSS أو خطوط عشوائية.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {([['primary', 'اللون الأساسي'], ['accent', 'اللون البارز'], ['surface', 'الخلفية'], ['text', 'النص']] as const).map(([key, label]) => <label key={key} className="text-sm font-bold text-surface-200">{label}<span className="mt-2 flex gap-2"><input type="color" value={theme.tokens.brand[key]} onChange={(event) => updateBrand(key, event.target.value)} className="h-11 w-14 border border-surface-700 bg-surface-950" /><input value={theme.tokens.brand[key]} onChange={(event) => updateBrand(key, event.target.value)} maxLength={7} className="min-w-0 flex-1 border border-surface-700 bg-surface-950 px-3 font-mono text-sm text-white" /></span></label>)}
      </div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ThemeSelect label="لغة الواجهة" value={theme.locale} options={['ar-DZ', 'fr-DZ', 'en-DZ']} onChange={(locale) => setTheme((current) => current ? { ...current, locale: locale as StorefrontTheme['locale'], direction: locale === 'ar-DZ' ? 'RTL' : 'LTR' } : current)} />
        <ThemeSelect label="الخط" value={theme.tokens.font} options={['SYSTEM_ARABIC', 'SYSTEM_SANS', 'SERIF_DISPLAY']} onChange={(font) => updateTokens({ font: font as StorefrontTheme['tokens']['font'] })} />
        <ThemeSelect label="حجم الأساس" value={theme.tokens.baseSize} options={['COMPACT', 'COMFORTABLE', 'SPACIOUS']} onChange={(baseSize) => updateTokens({ baseSize: baseSize as StorefrontTheme['tokens']['baseSize'] })} />
        <ThemeSelect label="الاستدارة" value={theme.tokens.radius} options={['NONE', 'SMALL', 'MEDIUM']} onChange={(radius) => updateTokens({ radius: radius as StorefrontTheme['tokens']['radius'] })} />
        <ThemeSelect label="عرض المحتوى" value={theme.tokens.contentWidth} options={['STANDARD', 'WIDE']} onChange={(contentWidth) => updateTokens({ contentWidth: contentWidth as StorefrontTheme['tokens']['contentWidth'] })} />
        <ThemeSelect label="تباعد المقاطع" value={theme.tokens.sectionSpacing} options={['COMPACT', 'COMFORTABLE', 'SPACIOUS']} onChange={(sectionSpacing) => updateTokens({ sectionSpacing: sectionSpacing as StorefrontTheme['tokens']['sectionSpacing'] })} />
      </div>
    </section>

    <section className="border border-surface-800 bg-surface-900/50 p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><h2 className="text-lg font-black text-white">مقاطع الصفحة الرئيسية</h2><p className="mt-1 text-sm text-surface-400">ترتيب ثابت ومحدود. رأس المتجر وتذييله محميان.</p></div><div className="flex flex-wrap gap-2">{addable.map((definition) => <button key={definition.type} type="button" onClick={() => updateSections([...homeSections.slice(0, -1), newSection(definition.type), homeSections[homeSections.length - 1]])} className="inline-flex min-h-9 items-center gap-1 border border-surface-700 px-3 text-xs font-bold text-surface-200 hover:border-brand-400"><Plus className="h-3.5 w-3.5" />{SECTION_LABELS[definition.type]}</button>)}</div></div>
      <div className="mt-5 space-y-3">{homeSections.map((section, index) => {
        const locked = section.type === 'HEADER' || section.type === 'FOOTER';
        return <article key={section.id} className="border border-surface-800 bg-surface-950/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-mono text-surface-500">{section.id}</p><h3 className="mt-1 font-black text-white">{SECTION_LABELS[section.type]}</h3></div><div className="flex items-center gap-1"><label className="me-2 flex items-center gap-2 text-xs font-bold text-surface-300"><input type="checkbox" checked={section.enabled} disabled={locked} onChange={(event) => updateSection(index, { enabled: event.target.checked })} />مفعّل</label><button type="button" onClick={() => move(index, -1)} disabled={index === 0 || locked} className="grid h-9 w-9 place-items-center border border-surface-800 text-surface-300 disabled:opacity-30" aria-label="نقل للأعلى"><ArrowUp className="h-4 w-4" /></button><button type="button" onClick={() => move(index, 1)} disabled={index === homeSections.length - 1 || locked} className="grid h-9 w-9 place-items-center border border-surface-800 text-surface-300 disabled:opacity-30" aria-label="نقل للأسفل"><ArrowDown className="h-4 w-4" /></button><button type="button" onClick={() => updateSections(homeSections.filter((_, current) => current !== index))} disabled={locked} className="grid h-9 w-9 place-items-center border border-surface-800 text-red-300 disabled:opacity-30" aria-label="حذف المقطع"><Trash2 className="h-4 w-4" /></button></div></div>
          <SectionSettings section={section} onChange={(key, value) => updateSetting(index, key, value)} onBlocks={(blocks) => updateSection(index, { blocks })} />
        </article>;
      })}</div>
    </section>
  </div>;
}

function ThemeSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="text-sm font-bold text-surface-200">{label}<select value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-11 w-full border border-surface-700 bg-surface-950 px-3 text-sm text-white">{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

function SectionSettings({ section, onChange, onBlocks }: { section: StorefrontThemeSection; onChange: (key: string, value: string | number | boolean | null) => void; onBlocks: (blocks: StorefrontThemeSection['blocks']) => void }) {
  const stringValue = (key: string) => typeof section.settings[key] === 'string' ? section.settings[key] as string : '';
  return <div className="mt-4 grid gap-4 border-t border-surface-800 pt-4 sm:grid-cols-2">
    {'announcement' in section.settings && <SettingInput label="شريط الإعلان" value={stringValue('announcement')} maxLength={160} onChange={(value) => onChange('announcement', value || null)} />}
    {'eyebrow' in section.settings && <SettingInput label="العنوان التمهيدي" value={stringValue('eyebrow')} maxLength={80} onChange={(value) => onChange('eyebrow', value || null)} />}
    {'heading' in section.settings && <SettingInput label="العنوان" value={stringValue('heading')} maxLength={120} onChange={(value) => onChange('heading', value)} />}
    {'title' in section.settings && <SettingInput label="العنوان" value={stringValue('title')} maxLength={120} onChange={(value) => onChange('title', value)} />}
    {'text' in section.settings && <SettingInput label="النص" value={stringValue('text')} maxLength={600} multiline onChange={(value) => onChange('text', value || null)} />}
    {'body' in section.settings && <SettingInput label="المحتوى" value={stringValue('body')} maxLength={2000} multiline onChange={(value) => onChange('body', value)} />}
    {'legalText' in section.settings && <SettingInput label="النص القانوني" value={stringValue('legalText')} maxLength={300} multiline onChange={(value) => onChange('legalText', value || null)} />}
    {'imageUrl' in section.settings && <SettingInput label="رابط الصورة الآمن" value={stringValue('imageUrl')} maxLength={2048} onChange={(value) => onChange('imageUrl', value || null)} />}
    {'limit' in section.settings && <label className="text-sm font-bold text-surface-200">عدد المنتجات<input type="number" min={1} max={24} value={Number(section.settings.limit)} onChange={(event) => onChange('limit', Number(event.target.value))} className="mt-2 min-h-11 w-full border border-surface-700 bg-surface-950 px-3 text-white" /></label>}
    {'alignment' in section.settings && <ThemeSelect label="المحاذاة" value={stringValue('alignment')} options={['START', 'CENTER']} onChange={(value) => onChange('alignment', value)} />}
    {'tone' in section.settings && <ThemeSelect label="النبرة" value={stringValue('tone')} options={['PRIMARY', 'ACCENT', 'NEUTRAL']} onChange={(value) => onChange('tone', value)} />}
    {(['showLogo', 'showStoreName', 'showSearch', 'showCategories', 'showDescription'] as const).filter((key) => key in section.settings).map((key) => <label key={key} className="flex items-center gap-2 self-end py-3 text-sm font-bold text-surface-200"><input type="checkbox" checked={section.settings[key] === true} onChange={(event) => onChange(key, event.target.checked)} />{key}</label>)}
    {section.blocks.map((block, blockIndex) => <div key={block.id} className="grid gap-3 border border-surface-800 p-3 sm:col-span-2 sm:grid-cols-2"><SettingInput label={`${block.type} · النص`} value={block.settings.label} maxLength={80} onChange={(value) => onBlocks(section.blocks.map((current, index) => index === blockIndex ? { ...current, settings: { ...current.settings, label: value } } : current))} /><SettingInput label="الرابط داخل المتجر" value={block.settings.href} maxLength={512} onChange={(value) => onBlocks(section.blocks.map((current, index) => index === blockIndex ? { ...current, settings: { ...current.settings, href: value } } : current))} /></div>)}
  </div>;
}
