'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { X, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { MediaFile } from './MediaUploader';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ProductGalleryProps {
  files: MediaFile[];
  onReorder: (files: MediaFile[]) => void;
  onRemove: (id: string) => void;
  onSetPrimary: (id: string) => void;
  className?: string;
}

export function ProductGallery({
  files,
  onReorder,
  onRemove,
  onSetPrimary,
  className,
}: ProductGalleryProps) {
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  if (files.length === 0) return null;

  const handleDragStart = (e: React.DragEvent, index: number) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
    setDraggedIndex(index);
  };

  const handleDragEnter = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;
    setDragOverIndex(index);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex !== null && draggedIndex !== dropIndex) {
      const newFiles = [...files];
      const [moved] = newFiles.splice(draggedIndex, 1);
      newFiles.splice(dropIndex, 0, moved);
      onReorder(newFiles);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className={cn("grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4", className)}>
      {files.map((file, index) => {
        const isDragging = draggedIndex === index;
        const isDragOver = dragOverIndex === index;

        return (
          <div
            key={file.id}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragEnter={(e) => handleDragEnter(e, index)}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
            onDrop={(e) => handleDrop(e, index)}
            className={cn(
              "relative group aspect-square rounded-lg border overflow-hidden bg-surface-100 cursor-move transition-all duration-200",
              file.error ? "border-red-300" : file.isPrimary ? "border-brand-500 ring-2 ring-brand-500" : "border-surface-200 dark:border-surface-700",
              isDragging && "opacity-50 scale-95",
              isDragOver && "scale-105 shadow-lg border-brand-400 z-10"
            )}
          >
            <Image
              src={file.url}
              alt="Preview"
              fill
              className={cn("object-cover pointer-events-none", file.progress < 100 && "opacity-50 blur-sm", file.error && "opacity-30 blur-sm")}
              sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
            />
            
            {/* Overlay / Progress */}
            {file.progress > 0 && file.progress < 100 && !file.error && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="w-12 h-12 relative flex items-center justify-center bg-white/50 rounded-full backdrop-blur-sm">
                   <svg className="w-10 h-10 text-brand-500" viewBox="0 0 36 36">
                    <path
                      className="text-surface-200 dark:text-surface-700"
                      stroke="currentColor"
                      strokeWidth="3"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                    <path
                      className="text-brand-500"
                      strokeDasharray={`${file.progress}, 100`}
                      stroke="currentColor"
                      strokeWidth="3"
                      fill="none"
                      d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                    />
                  </svg>
                </div>
              </div>
            )}

            {/* Error overlay */}
            {file.error && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 dark:bg-black/90 p-2 text-center backdrop-blur-sm pointer-events-none">
                <AlertCircle className="w-6 h-6 text-red-500 mb-1" />
                <span className="text-[10px] text-red-600 font-semibold leading-tight">{file.error}</span>
              </div>
            )}

            {/* Hover Actions */}
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2">
              <div className="flex justify-between items-start">
                {!file.isPrimary && !file.error && file.progress === 100 ? (
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onSetPrimary(file.id); }}
                    className="text-[10px] bg-white/20 hover:bg-white/40 text-white px-2 py-1 rounded backdrop-blur-sm transition-colors cursor-pointer"
                  >
                    رئيسي
                  </button>
                ) : <div></div>}
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onRemove(file.id); }}
                  className="p-1 bg-red-500/80 hover:bg-red-600 text-white rounded backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
              {file.isPrimary && (
                <span className="text-[10px] font-medium text-white bg-brand-500/80 px-2 py-0.5 rounded w-max backdrop-blur-sm cursor-default">
                  الصورة الرئيسية
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
