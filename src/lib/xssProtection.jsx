import React, { useMemo } from 'react';
import DOMPurify from 'dompurify';

function sanitizeText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/javascript:/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/data:/gi, '')
    .replace(/vbscript:/gi, '')
    .trim();
}

export function useSecureText(text) {
  return useMemo(() => sanitizeText(text), [text]);
}

const strictPurifyConfig = {
  ALLOWED_TAGS: ['b', 'i', 'em', 'strong', 'a', 'p', 'br'],
  ALLOWED_ATTR: ['href', 'title'],
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'img', 'video', 'audio', 'canvas', 'svg', 'math'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout', 'onfocus', 'onblur', 'onchange', 'onsubmit', 'onkeydown', 'onkeyup', 'onkeypress', 'ondblclick', 'oncontextmenu', 'ontouchstart', 'ontouchend', 'ontouchmove'],
  KEEP_CONTENT: true,
  RETURN_DOM: false,
  RETURN_DOM_FRAGMENT: false,
  SANITIZE_DOM: true,
  SAFE_FOR_TEMPLATES: true,
  WHOLE_DOCUMENT: false,
  FORCE_BODY: false,
};

const articlePurifyConfig = {
  ALLOWED_TAGS: ['p', 'br', 'strong', 'em', 'b', 'i', 'u', 'a', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'code', 'pre', 'span', 'div', 'hr'],
  ALLOWED_ATTR: ['href', 'title', 'target', 'rel', 'class'],
  ALLOW_DATA_ATTR: false,
  FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'img', 'video', 'audio', 'canvas', 'svg', 'math', 'link', 'meta'],
  FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout', 'onfocus', 'onblur', 'onchange', 'onsubmit', 'onkeydown', 'onkeyup', 'onkeypress', 'ondblclick', 'oncontextmenu'],
  KEEP_CONTENT: true,
  RETURN_DOM: false,
  SANITIZE_DOM: true,
  SAFE_FOR_TEMPLATES: true,
};

function addLinkHook(allowTel = false) {
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      const href = node.getAttribute('href');
      if (href) {
        const allowed = allowTel ? /^(https?:|mailto:|tel:)/i : /^(https?:|mailto:)/i;
        if (!href.match(allowed)) {
          node.removeAttribute('href');
        } else if (href.match(/^https?:/i)) {
          node.setAttribute('rel', 'noopener noreferrer');
          node.setAttribute('target', '_blank');
        }
      }
    }
  });
}

export function sanitizeUserContent(content) {
  if (!content || typeof content !== 'string') return '';
  addLinkHook(false);
  const sanitized = DOMPurify.sanitize(content, strictPurifyConfig);
  DOMPurify.removeAllHooks();
  return sanitized;
}

export function sanitizeArticleContent(content) {
  if (!content || typeof content !== 'string') return '';
  addLinkHook(false);
  const sanitized = DOMPurify.sanitize(content, articlePurifyConfig);
  DOMPurify.removeAllHooks();
  return sanitized;
}

export function SecureHTML({ content, className = '', as: Element = 'div', strict = true, ...rest }) {
  const sanitizedContent = useMemo(() => {
    if (!content) return '';
    const config = strict ? strictPurifyConfig : articlePurifyConfig;
    addLinkHook(true);
    const sanitized = DOMPurify.sanitize(content, config);
    DOMPurify.removeAllHooks();
    return sanitized;
  }, [content, strict]);

  return (
    <Element
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedContent }}
      {...rest}
    />
  );
}

export function SecureUserContent({ content, className = '' }) {
  const sanitized = useMemo(() => sanitizeUserContent(content), [content]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: sanitized }} />;
}

export function withXSSProtection(Component) {
  return function SecureComponent(props) {
    const secureProps = Object.keys(props).reduce((acc, key) => {
      const value = props[key];
      acc[key] = typeof value === 'string' && !key.startsWith('on') ? sanitizeText(value) : value;
      return acc;
    }, {});
    return <Component {...secureProps} />;
  };
}

// Aliases for backward compatibility with sanitization.js consumers
export const sanitizeInput = sanitizeText;
export const sanitizeHTML = sanitizeArticleContent;
export const sanitizeMessage = sanitizeText;

export function sanitizeProfile(profile) {
  if (!profile || typeof profile !== 'object') return {};
  const sanitized = { ...profile };
  ['name', 'email', 'username', 'bio', 'location', 'website'].forEach(field => {
    if (sanitized[field]) sanitized[field] = sanitizeText(sanitized[field]);
  });
  delete sanitized.password;
  delete sanitized.password_hash;
  delete sanitized.passwordHash;
  return sanitized;
}
