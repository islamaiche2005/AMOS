export interface INotificationProvider {
  sendEmail(to: string, subject: string, body: string, templateId?: string): Promise<void>;
  sendSMS(to: string, message: string): Promise<void>;
  sendPush(token: string, title: string, body: string, data?: any): Promise<void>;
}
