import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { renderParts, coverParts, PAGES } from '@cf/shared';

const loaded = new Set();
// @font-face does not work inside shadow DOM, so template fonts are linked once on the page itself
export function useFonts(href) {
  useEffect(() => {
    if (!href || loaded.has(href)) return;
    loaded.add(href);
    Object.assign(document.head.appendChild(document.createElement('link')), { rel: 'stylesheet', href });
  }, [href]);
}

export const pagesOf = (h, tpl, z) => {
  const ph = PAGES[z?.page || tpl.page?.size || 'A4'][1], m = tpl.page?.margin ?? 40;
  return Math.max(1, Math.ceil((h - 2 * m) / (ph - 2 * m) - 0.001));
};

// The paper is rendered inside a shadow root (template CSS can never leak into the app) and scaled to fit its container.
// live: links in the paper can be clicked (only the main editor preview); in thumbnails clicks fall through to the card
function Paper({ parts, tpl, custom, zoom = 1, width, onMeasure, className, style, live }) {
  const box = useRef(), host = useRef();
  const [measured, setW] = useState(0), [h, setH] = useState(1123), w = width ?? measured; // width: parent-supplied fit width (editor zoom)
  const pw = PAGES[custom?.page || tpl.page?.size || 'A4'][0];
  useFonts(parts.fonts);

  useEffect(() => {
    const a = new ResizeObserver(([e]) => setW(e.contentRect.width));
    const b = new ResizeObserver(() => host.current && setH(host.current.offsetHeight)); // can fire once after the preview unmounts
    a.observe(box.current);
    b.observe(host.current);
    return () => { a.disconnect(); b.disconnect(); };
  }, []);
  useLayoutEffect(() => {
    const root = host.current.shadowRoot || host.current.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${parts.css}${live ? '' : 'a{pointer-events:none}'}</style><div class="paper">${parts.body}</div>`;
    setH(host.current.offsetHeight);
  }, [parts, live]);
  const s = (w / pw) * zoom;
  useEffect(() => onMeasure?.({ height: h, pages: pagesOf(h, tpl, custom), scale: s }), [h, s, tpl, custom]);

  return (
    <div ref={box} className={className} style={style}>
      <div style={{ height: h * s, width: pw * s }}>
        <div ref={host} style={{ display: 'block', width: pw, transformOrigin: 'top left', transform: `scale(${s || 0.01})` }} />
      </div>
    </div>
  );
}

export function ResumeView({ content, custom, tpl, ...p }) {
  const parts = useMemo(() => renderParts(content, custom, tpl), [content, custom, tpl]);
  return <Paper parts={parts} tpl={tpl} custom={custom} {...p} />;
}

export function CoverView({ cover, resume, tpl, ...p }) {
  const parts = useMemo(() => coverParts(cover, resume.content, resume.customization, tpl), [cover, resume, tpl]);
  return <Paper parts={parts} tpl={tpl} custom={resume.customization} {...p} />;
}
