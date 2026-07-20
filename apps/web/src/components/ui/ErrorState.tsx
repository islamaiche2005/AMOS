import React from 'react';
import { AlertCircle } from 'lucide-react';

interface ErrorStateProps {
  title?: string;
  message: string;
}

export function ErrorState({ title = 'An error occurred', message }: ErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-12 text-center rounded-lg border border-red-200 bg-red-50">
      <AlertCircle className="w-8 h-8 text-red-500 mb-4" />
      <h3 className="text-lg font-medium text-red-900">{title}</h3>
      <p className="mt-1 text-sm text-red-600">{message}</p>
    </div>
  );
}
