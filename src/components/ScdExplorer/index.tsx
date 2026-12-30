import {useCallback, useEffect, useRef, type ReactNode} from 'react';
import {useHistory, useLocation} from '@docusaurus/router';
import styles from './styles.module.css';

/** Tab values are `type-0` to `type-7`; the open one is in the URL as `?type=type-2`. */
const PARAM = 'type';
const ANCHOR = 'explore';

function scrollToTabs() {
  document.getElementById(ANCHOR)?.scrollIntoView();
}

function useOpenType() {
  const history = useHistory();
  return useCallback(
    (type: number) => {
      const search = new URLSearchParams(history.location.search);
      search.set(PARAM, `type-${type}`);
      history.push({...history.location, search: search.toString(), hash: ''});
      // Wait for the tab to change, or the jump is lost while the page redraws.
      requestAnimationFrame(() => requestAnimationFrame(scrollToTabs));
    },
    [history],
  );
}

/** A type name that opens its tab. A real link, so it can be copied or opened in a new window. */
export function ScdLink({type}: {type: number}): ReactNode {
  const open = useOpenType();
  return (
    <a
      className={styles.link}
      href={`?${PARAM}=type-${type}#${ANCHOR}`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        open(type);
      }}>
      Type {type}
    </a>
  );
}

/** Mermaid leaves its node ids empty, so a type node is found by its label: "Type 2: ...". */
function typeOf(node: Element): number | null {
  const match = /^\s*Type ([0-7]):/.exec(node.textContent ?? '');
  return match ? Number(match[1]) : null;
}

/** Makes the type nodes of the Mermaid graph inside it work as buttons. */
export function ScdGraph({children}: {children: ReactNode}): ReactNode {
  const ref = useRef<HTMLDivElement>(null);
  const drawn = useRef(false);
  const open = useOpenType();
  const active = new URLSearchParams(useLocation().search).get(PARAM);

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    // Mermaid draws after the page loads, and again when the colour mode changes.
    const mark = () => {
      root.querySelectorAll('g.node').forEach((node) => {
        const type = typeOf(node);
        if (type === null) return;
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        node.setAttribute('aria-label', `Open Type ${type}`);
        node.setAttribute('data-scd', active === `type-${type}` ? 'active' : 'idle');
      });
    };
    mark();
    const observer = new MutationObserver(() => {
      mark();
      // A direct link lands before the graph above it is drawn, which pushes the tabs down.
      if (!drawn.current && root.querySelector('svg')) {
        drawn.current = true;
        if (window.location.hash === `#${ANCHOR}`) requestAnimationFrame(scrollToTabs);
      }
    });
    observer.observe(root, {childList: true, subtree: true});
    return () => observer.disconnect();
  }, [active]);

  const openFrom = (target: EventTarget): boolean => {
    const node = (target as Element).closest('g.node');
    const type = node ? typeOf(node) : null;
    if (type === null) return false;
    open(type);
    return true;
  };

  return (
    <div
      ref={ref}
      className={styles.graph}
      onClick={(event) => openFrom(event.target)}
      onKeyDown={(event) => {
        if ((event.key === 'Enter' || event.key === ' ') && openFrom(event.target)) {
          event.preventDefault();
        }
      }}>
      {children}
    </div>
  );
}

/** Wide tables scroll sideways inside the tab instead of being cut off. */
export function ScdTables({children}: {children: ReactNode}): ReactNode {
  return <div className={styles.tables}>{children}</div>;
}
