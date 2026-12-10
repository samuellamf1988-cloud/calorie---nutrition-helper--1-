// services/markdownService.ts
import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({
  breaks: true,
  gfm: true,
});

/**
 * 将 Markdown 安全转换为经过 XSS 过滤的 HTML 字符串
 */
export const renderSafeMarkdown = (markdownText: string): string => {
  const rawHtml = marked.parse(markdownText, { async: false }) as string;
  return DOMPurify.sanitize(rawHtml);
};
