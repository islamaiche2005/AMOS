'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { UploadCloud, X, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { MediaService } from '@/lib/media/media-service';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export interface MediaFile {
  id: string; // Internal temporary ID until uploaded
  providerId?: string; // ID assigned by storage provider
  file?: File;
  url: string;
  progress: number;
  error?: string;
  isPrimary?: boolean;
}

interface MediaUploaderProps {
  files: MediaFile[];
  onChange: React.Dispatch<React.SetStateAction<MediaFile[]>>;
  maxFiles?: number;
  maxSizeMB?: number;
  acceptedTypes?: string[];
  className?: string;
}

export function MediaUploader({
  files,
  onChange,
  maxFiles = 10,
  maxSizeMB = 5,
  acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  className,
}: MediaUploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Memory Management: Revoke Object URLs when component unmounts
  useEffect(() => {
    return () => {
      files.forEach((f) => {
        if (f.url.startsWith('blob:')) {
          URL.revokeObjectURL(f.url);
        }
      });
    };
    // We don't want to revoke when files array changes, ONLY on unmount.
    // Individual revocations happen in removeFile.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const validateFile = (file: File): string | undefined => {
    if (!acceptedTypes.includes(file.type)) {
      return 'نوع الملف غير مدعوم';
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      return `حجم الملف يتجاوز ${maxSizeMB}MB`;
    }
    return undefined;
  };

  const executeUpload = async (file: File, internalId: string) => {
    try {
      const result = await MediaService.uploadFile(file, (e) => {
        onChange((prev) => 
          prev.map(f => f.id === internalId ? { ...f, progress: e.progress } : f)
        );
      });

      onChange((prev) => 
        prev.map(f => f.id === internalId ? { 
          ...f, 
          progress: 100, 
          providerId: result.providerId,
          // We can optionally replace the local blob URL with the remote URL
          // But replacing it might cause a flicker, so we leave the blob URL for preview
        } : f)
      );
    } catch (err: any) {
      onChange((prev) => 
        prev.map(f => f.id === internalId ? { ...f, error: 'فشل الرفع' } : f)
      );
    }
  };

  const processFiles = useCallback((newFiles: File[]) => {
    if (files.length + newFiles.length > maxFiles) {
      alert(`الحد الأقصى هو ${maxFiles} ملفات.`);
      return;
    }

    const newMediaFiles = newFiles.map((file) => {
      const error = validateFile(file);
      const id = Math.random().toString(36).substring(7);
      
      return {
        id,
        file,
        url: URL.createObjectURL(file), // Local Preview URL
        progress: error ? 0 : 0, 
        error,
        isPrimary: files.length === 0, // First file is primary by default
      };
    });

    onChange((prev) => [...prev, ...newMediaFiles]);

    // Dispatch uploads via MediaService
    newMediaFiles.forEach((media) => {
      if (!media.error && media.file) {
        executeUpload(media.file, media.id);
      }
    });
  }, [files, maxFiles, onChange, maxSizeMB, acceptedTypes]);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        processFiles(Array.from(e.dataTransfer.files));
      }
    },
    [processFiles]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      processFiles(Array.from(e.target.files));
    }
    // Reset input so the same file can be selected again if needed
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeFile = async (id: string) => {
    const fileToRemove = files.find(f => f.id === id);
    if (fileToRemove) {
      // Memory Management: Revoke Object URL eagerly
      if (fileToRemove.url.startsWith('blob:')) {
        URL.revokeObjectURL(fileToRemove.url);
      }
      // If uploaded, delete via MediaService
      if (fileToRemove.providerId) {
        try {
          await MediaService.deleteFile(fileToRemove.providerId);
        } catch (error) {
          console.error("Failed to delete from provider", error);
        }
      }
    }

    onChange((prev) => {
      const newFiles = prev.filter(f => f.id !== id);
      // Ensure one primary exists
      if (newFiles.length > 0 && !newFiles.some(f => f.isPrimary)) {
        newFiles[0].isPrimary = true;
      }
      return newFiles;
    });
  };

  const setPrimary = (id: string) => {
    onChange((prev) => prev.map(f => ({ ...f, isPrimary: f.id === id })));
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          "relative flex flex-col items-center justify-center w-full h-48 border-2 border-dashed rounded-xl cursor-pointer transition-colors",
          isDragging
            ? "border-brand-500 bg-brand-50 dark:bg-brand-900/10"
            : "border-surface-300 dark:border-surface-700 bg-surface-50 hover:bg-surface-100 dark:bg-surface-800/50 dark:hover:bg-surface-800"
        )}
      >
        <div className="flex flex-col items-center justify-center pt-5 pb-6">
          <UploadCloud className={cn("w-10 h-10 mb-3 text-surface-400", isDragging && "text-brand-500")} />
          <p className="mb-2 text-sm text-surface-500 dark:text-surface-400">
            <span className="font-semibold">انقر للرفع</span> أو اسحب وأفلت
          </p>
          <p className="text-xs text-surface-400 dark:text-surface-500">
            PNG, JPG, WEBP (الحد الأقصى {maxSizeMB}MB)
          </p>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          multiple
          accept={acceptedTypes.join(',')}
          onChange={handleFileChange}
        />
      </div>

      {/* Previews */}
      {files.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {files.map((file) => (
            <div
              key={file.id}
              className={cn(
                "relative group aspect-square rounded-lg border overflow-hidden bg-surface-100",
                file.error ? "border-red-300" : file.isPrimary ? "border-brand-500 ring-2 ring-brand-500" : "border-surface-200 dark:border-surface-700"
              )}
            >
              <Image
                src={file.url}
                alt="Preview"
                fill
                className={cn("object-cover", file.progress < 100 && "opacity-50 blur-sm", file.error && "opacity-30 blur-sm")}
                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 25vw, 20vw"
              />
              
              {/* Overlay / Progress */}
              {file.progress > 0 && file.progress < 100 && !file.error && (
                <div className="absolute inset-0 flex items-center justify-center">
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
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 dark:bg-black/90 p-2 text-center backdrop-blur-sm">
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
                      onClick={(e) => { e.stopPropagation(); setPrimary(file.id); }}
                      className="text-[10px] bg-white/20 hover:bg-white/40 text-white px-2 py-1 rounded backdrop-blur-sm transition-colors"
                    >
                      رئيسي
                    </button>
                  ) : <div></div>}
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); removeFile(file.id); }}
                    className="p-1 bg-red-500/80 hover:bg-red-600 text-white rounded backdrop-blur-sm transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                {file.isPrimary && (
                  <span className="text-[10px] font-medium text-white bg-brand-500/80 px-2 py-0.5 rounded w-max backdrop-blur-sm">
                    الصورة الرئيسية
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
