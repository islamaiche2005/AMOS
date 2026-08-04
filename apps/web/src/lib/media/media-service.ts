import { StorageProvider, UploadProgressEvent } from './storage-provider';
import { MockStorageProvider } from './providers/mock-provider';

// Determine the provider based on environment variables (Mock for now to ensure isolation)
const currentProvider: StorageProvider = new MockStorageProvider();

export const MediaService = {
  /**
   * Uploads a file using the configured storage provider.
   */
  uploadFile: async (file: File, onProgress?: (e: UploadProgressEvent) => void) => {
    return currentProvider.upload(file, onProgress);
  },

  /**
   * Deletes a file using the configured storage provider.
   */
  deleteFile: async (providerId: string) => {
    return currentProvider.delete(providerId);
  }
};
