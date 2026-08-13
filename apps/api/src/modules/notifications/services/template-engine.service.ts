import { Injectable, Logger } from '@nestjs/common';
import { safePersistedErrorMessage } from '../../../common/security/safe-persisted-error';

@Injectable()
export class TemplateEngineService {
  private readonly logger = new Logger(TemplateEngineService.name);

  /**
   * Safely renders a template string with variables from a context object.
   * e.g. "Hello {{user.name}}" with context { user: { name: "John" } }
   * Returns "Hello John".
   * 
   * It only supports dot notation for object traversal.
   * It strips out any script tags to prevent basic XSS if rendered in HTML.
   */
  render(template: string, context: Record<string, any>): string {
    if (!template) return '';

    try {
      // Replace variables in the format {{variable.path}}
      const rendered = template.replace(/\{\{([\w\.]+)\}\}/g, (match, path) => {
        const value = this.getValueFromPath(context, path);
        // Fallback to empty string if not found, to avoid 'undefined' in the output
        return value !== undefined && value !== null ? String(value) : '';
      });

      // Basic sanitization against scripts
      return rendered.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');
    } catch (err) {
      const error = err as Error;
      this.logger.error(`Error rendering template: ${safePersistedErrorMessage(error)}`);
      return template;
    }
  }

  private getValueFromPath(obj: Record<string, any>, path: string): any {
    const keys = path.split('.');
    let current = obj;
    for (const key of keys) {
      if (current === undefined || current === null || typeof current !== 'object') {
        return undefined;
      }
      current = current[key];
    }
    return current;
  }
}
