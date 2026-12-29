import { createElement } from 'react';

export default function Brand({ className = '', onClick, children, centered = false }) {
  const Tag = onClick ? 'button' : 'div';
  return createElement(Tag, {
    className: `${className} brand-lockup${centered ? ' centered' : ''}`,
    ...(onClick ? { onClick, type: 'button' } : {}),
    'aria-label': onClick ? 'Vashistreet home' : undefined,
  },
    <svg className="brand-symbol" viewBox="0 0 40 40" aria-hidden="true">
      <path className="brand-symbol-frame" d="M20 2.5 36 11.25v17.5L20 37.5 4 28.75v-17.5L20 2.5Z" />
      <path className="brand-symbol-v" d="m11.7 12.1 7.2 16 9.4-19.2" />
      <path className="brand-symbol-stitch" d="m21.6 28.4 7.2-14.6" />
    </svg>,
    <span className="brand-word">vashi<span>street</span><sup>®</sup></span>,
    children
  );
}
