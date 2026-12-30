import {useEffect, useState, type ReactNode} from 'react';
import {useLocation} from '@docusaurus/router';
import styles from './styles.module.css';

/** Also read by the inline script in docusaurus.config.ts, before the page is drawn. */
const STORAGE_KEY = 'dwh-wide-view';

/** Navbar button that hides the left menu and the contents list, and remembers the choice. */
export default function WideView({mobile}: {mobile?: boolean}): ReactNode {
  const [wide, setWide] = useState(false);
  const {pathname} = useLocation();

  useEffect(() => {
    setWide(document.documentElement.hasAttribute('data-wide'));
  }, []);

  // Small screens already hide both sidebars.
  if (mobile || !pathname.startsWith('/docs')) return null;

  const toggle = () => {
    const root = document.documentElement;
    const next = !wide;
    // Keep the reader's place: the text reflows when the width changes.
    const article = document.querySelector('article');
    const box = article?.getBoundingClientRect();
    const anchor = box
      ? document.elementFromPoint(box.left + box.width / 2, window.innerHeight / 3)
      : null;
    const before = anchor?.getBoundingClientRect().top ?? 0;

    root.toggleAttribute('data-wide', next);
    try {
      localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
    } catch {
      // Storage can be blocked; the button still works for this page.
    }
    setWide(next);

    if (anchor && article?.contains(anchor) && window.scrollY > 0) {
      window.scrollBy(0, anchor.getBoundingClientRect().top - before);
    }
  };

  return (
    <button
      type="button"
      className={`clean-btn navbar__item ${styles.button}`}
      aria-pressed={wide}
      aria-label="Hide sidebars"
      title={wide ? 'Show the sidebars' : 'Hide the sidebars and use the full width'}
      onClick={toggle}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {wide ? (
          <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
        ) : (
          <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
        )}
      </svg>
      <span className={styles.label}>{wide ? 'Show sidebars' : 'Full width'}</span>
    </button>
  );
}
