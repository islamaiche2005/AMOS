export interface IAIProvider {
  generateText(prompt: string, context?: any): Promise<string>;
  analyzeImage(imageUrl: string, prompt?: string): Promise<any>;
  generateEmbeddings(text: string): Promise<number[]>;
}
