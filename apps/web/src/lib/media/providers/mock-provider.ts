import { StorageProvider, UploadProgressEvent } from '../storage-provider';

export class MockStorageProvider implements StorageProvider {
  async upload(file: File, onProgress?: (e: UploadProgressEvent) => void): Promise<{ url: string; providerId: string }> {
    return new Promise((resolve) => {
      let progress = 10;
      if (onProgress) onProgress({ progress });

      const interval = setInterval(() => {
        progress += Math.floor(Math.random() * 30);
        
        if (progress >= 100) {
          progress = 100;
          clearInterval(interval);
          
          if (onProgress) onProgress({ progress });
          
          // In a real provider, this would be a remote URL (e.g. S3/Cloudinary)
          resolve({
            url: URL.createObjectURL(file), 
            providerId: `mock_${Math.random().toString(36).substring(7)}`
          });
        } else {
          if (onProgress) onProgress({ progress });
        }
      }, 500);
    });
  }

  async delete(providerId: string): Promise<void> {
    return new Promise((resolve) => {
      setTimeout(() => resolve(), 300);
    });
  }
}
