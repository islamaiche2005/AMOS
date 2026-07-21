export interface StorageProvider {
  upload(buffer: Buffer, path: string): Promise<void>;
  delete(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
  getUrl(path: string): string;
  copy(source: string, destination: string): Promise<void>;
  move(source: string, destination: string): Promise<void>;
}
