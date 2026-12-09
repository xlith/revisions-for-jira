import DOMPurify from 'dompurify';

const ALLOWED_ATTR = ['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'start', 'type'];

/** Revision HTML is user-editable content: everything shown goes through here first. */
export function sanitize(html: string): string {
  if (!DOMPurify.isSupported) throw new Error('HTML sanitizer unavailable; refusing to display revisions.');
  const body = DOMPurify.sanitize(html, {
    ALLOWED_ATTR,
    FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'iframe'],
    RETURN_DOM: true,
  }) as HTMLElement;
  // Named anchors (`<a name>`) differ between HTML and wiki rendering and carry no content.
  for (const a of Array.from(body.querySelectorAll('a:not([href])'))) a.replaceWith(...Array.from(a.childNodes));
  for (const a of Array.from(body.querySelectorAll('a[href]'))) {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  }
  return body.innerHTML;
}

export const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
