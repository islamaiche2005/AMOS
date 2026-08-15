'use client';

import React, { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

export type ConfirmVariant = 'danger' | 'success' | 'warning' | 'info';

export interface ConfirmDialogProps {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: ConfirmVariant;
  loading?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

const variantStyles: Record<ConfirmVariant, { icon: React.ElementType; colorClass: string; bgClass: string; buttonClass: string }> = {
  danger: {
    icon: AlertTriangle,
    colorClass: 'text-red-600 dark:text-red-500',
    bgClass: 'bg-red-100 dark:bg-red-900/30',
    buttonClass: 'bg-red-600 hover:bg-red-700 text-white focus-visible:ring-red-500',
  },
  warning: {
    icon: AlertCircle,
    colorClass: 'text-yellow-600 dark:text-yellow-500',
    bgClass: 'bg-yellow-100 dark:bg-yellow-900/30',
    buttonClass: 'bg-yellow-600 hover:bg-yellow-700 text-white focus-visible:ring-yellow-500',
  },
  success: {
    icon: CheckCircle2,
    colorClass: 'text-green-600 dark:text-green-500',
    bgClass: 'bg-green-100 dark:bg-green-900/30',
    buttonClass: 'bg-green-600 hover:bg-green-700 text-white focus-visible:ring-green-500',
  },
  info: {
    icon: Info,
    colorClass: 'text-blue-600 dark:text-blue-500',
    bgClass: 'bg-blue-100 dark:bg-blue-900/30',
    buttonClass: 'bg-blue-600 hover:bg-blue-700 text-white focus-visible:ring-blue-500',
  },
};

export function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  variant = 'warning',
  loading = false,
  disabled = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);

  // Handle ESC close and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (!loading && !disabled) {
          onCancel();
        }
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusableElements = dialogRef.current.querySelectorAll(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        ) as NodeListOf<HTMLElement>;
        
        if (focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            lastElement.focus();
            e.preventDefault();
          }
        } else {
          if (document.activeElement === lastElement) {
            firstElement.focus();
            e.preventDefault();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden'; // Prevent background scrolling

    // Auto focus first button on open
    const timer = setTimeout(() => {
      const cancelBtn = dialogRef.current?.querySelector('button') as HTMLElement;
      if (cancelBtn) cancelBtn.focus();
    }, 10);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
      clearTimeout(timer);
    };
  }, [isOpen, onCancel, loading, disabled]);

  if (!isOpen) return null;

  const style = variantStyles[variant];
  const Icon = style.icon;

  return (
    <div 
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 sm:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      aria-describedby="modal-description"
    >
      {/* Backdrop */}
      <div 
        className="fixed inset-0 bg-surface-900/60 dark:bg-black/60 backdrop-blur-sm transition-opacity"
        aria-hidden="true"
        onClick={() => !loading && !disabled && onCancel()}
      />

      {/* Dialog Panel */}
      <div 
        ref={dialogRef}
        className="relative transform overflow-hidden rounded-xl bg-white dark:bg-surface-900 text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg border border-surface-200 dark:border-surface-800"
      >
        <div className="px-4 pb-4 pt-5 sm:p-6 sm:pb-4">
          <div className="sm:flex sm:items-start gap-4">
            <div className={cn("mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full sm:mx-0 sm:h-10 sm:w-10", style.bgClass)}>
              <Icon className={cn("h-6 w-6", style.colorClass)} aria-hidden="true" />
            </div>
            <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-right w-full">
              <h3 className="text-lg font-semibold leading-6 text-surface-900 dark:text-white" id="modal-title">
                {title}
              </h3>
              <div className="mt-2">
                <p className="text-sm text-surface-500 dark:text-surface-400" id="modal-description">
                  {description}
                </p>
                {children && <div className="mt-4">{children}</div>}
              </div>
            </div>
          </div>
        </div>
        <div className="bg-surface-50 dark:bg-surface-800/50 px-4 py-3 sm:flex sm:flex-row-reverse sm:px-6 gap-3">
          <button
            type="button"
            className={cn(
              "inline-flex w-full justify-center rounded-lg px-4 py-2 text-sm font-semibold shadow-sm sm:w-auto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-surface-900 disabled:opacity-50 disabled:cursor-not-allowed",
              style.buttonClass
            )}
            onClick={onConfirm}
            disabled={loading || disabled}
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
          <button
            type="button"
            className="mt-3 inline-flex w-full justify-center rounded-lg bg-white dark:bg-surface-800 px-4 py-2 text-sm font-semibold text-surface-900 dark:text-surface-100 shadow-sm ring-1 ring-inset ring-surface-300 dark:ring-surface-700 hover:bg-surface-50 dark:hover:bg-surface-700 sm:mt-0 sm:w-auto transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500 dark:focus-visible:ring-offset-surface-900 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={onCancel}
            disabled={loading || disabled}
          >
            {cancelLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
