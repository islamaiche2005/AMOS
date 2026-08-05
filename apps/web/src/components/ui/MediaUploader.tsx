'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import Image from 'next/image';
import { UploadCloud, X, AlertCircle } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { MediaService } from '@/lib/media/media-service';
import { ProductGallery } from './ProductGallery';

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
      <ProductGallery
        files={files}
        onReorder={onChange}
        onRemove={removeFile}
        onSetPrimary={setPrimary}
      />
    </div>
  );
}
