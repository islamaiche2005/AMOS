'use client';

import React, { useState } from 'react';
import { MediaUploader, MediaFile } from '../../ui/MediaUploader';

export function MediaSection() {
  const [files, setFiles] = useState<MediaFile[]>([]);

  return (
    <div className="bg-white dark:bg-surface-900 shadow-sm border border-surface-200 dark:border-surface-800 rounded-xl p-6 space-y-6">
      <div>
        <h3 className="text-lg font-semibold text-surface-900 dark:text-white">الوسائط</h3>
        <p className="text-sm text-surface-500 mt-1">
          أضف صور المنتج. الصورة الأولى ستكون هي الرئيسية.
        </p>
      </div>
      
      <MediaUploader
        files={files}
        onChange={setFiles}
      />
    </div>
  );
}
