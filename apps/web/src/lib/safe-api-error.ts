import axios from 'axios';

export type SafeApiErrorKind = 'permission' | 'not-found' | 'network' | 'unknown';

export interface SafeApiError {
  kind: SafeApiErrorKind;
  status?: number;
  title: string;
  message: string;
}

export function toSafeApiError(error: unknown): SafeApiError {
  if (!axios.isAxiosError(error)) {
    return {
      kind: 'unknown',
      title: 'تعذر تحميل البيانات',
      message: 'حدث خطأ غير متوقع. أعد المحاولة بعد قليل.',
    };
  }

  const status = error.response?.status;
  if (status === 403) {
    return {
      kind: 'permission',
      status,
      title: 'الوصول غير مسموح',
      message: 'لا تملك الصلاحية المطلوبة لعرض هذه المساحة التشغيلية.',
    };
  }
  if (status === 404) {
    return {
      kind: 'not-found',
      status,
      title: 'السجل غير موجود',
      message: 'قد يكون السجل حُذف أو أنه خارج نطاق المتجر المحدد.',
    };
  }
  if (!error.response) {
    return {
      kind: 'network',
      title: 'تعذر الاتصال بالخادم',
      message: 'تحقق من الاتصال ومن تشغيل خدمة AMOS ثم أعد المحاولة.',
    };
  }
  return {
    kind: 'unknown',
    status,
    title: 'تعذر تحميل البيانات',
    message: 'لم يكتمل الطلب. أعد المحاولة دون مشاركة تفاصيل الخطأ الداخلية.',
  };
}
