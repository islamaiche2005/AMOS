export interface UploadProgressEvent {
  progress: number;
}

export interface StorageProvider {
  /**
   * Uploads a file to the storage provider.
   * @param file The file to upload.
   * @param onProgress Optional callback for upload progress.
   * @returns A promise resolving to the public URL and the provider-specific ID.
   */
  upload(file: File, onProgress?: (e: UploadProgressEvent) => void): Promise<{ url: string; providerId: string }>;
  
  /**
   * Deletes a file from the storage provider.
   * @param providerId The provider-specific ID of the file to delete.
   */
  delete(providerId: string): Promise<void>;
}
