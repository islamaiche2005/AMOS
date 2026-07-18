export interface IStorageProvider {
  /**
   * Upload a file to storage.
   * @param path The destination path/key in storage.
   * @param buffer The file content.
   * @param mimeType The content type of the file.
   * @returns The public URL or relative URI to access the file.
   */
  upload(path: string, buffer: Buffer, mimeType: string): Promise<string>;

  /**
   * Download a file from storage.
   * @param path The path/key in storage.
   * @returns The file content as a Buffer.
   */
  download(path: string): Promise<Buffer>;

  /**
   * Delete a file from storage.
   * @param path The path/key in storage.
   */
  delete(path: string): Promise<void>;

  /**
   * Check if a file exists.
   * @param path The path/key in storage.
   */
  exists(path: string): Promise<boolean>;

  /**
   * Generate a pre-signed URL for temporary access (if supported).
   * @param path The path/key in storage.
   * @param expiresInSeconds The duration the URL is valid for.
   */
  getSignedUrl(path: string, expiresInSeconds: number): Promise<string>;
}
