import {useEffect, useRef, useState, type ReactNode} from 'react';
import styles from './styles.module.css';

const DIAGRAM_URL = '/diagrams/designing-domain-agents.drawio';
const VIEWER_SRC = 'https://viewer.diagrams.net/js/viewer-static.min.js';

type GraphViewerApi = {
  createViewerForElement: (element: HTMLElement) => void;
};

declare global {
  interface Window {
    GraphViewer?: GraphViewerApi;
    onDrawioViewerLoad?: () => void;
  }
}

let xmlRequest: Promise<string> | null = null;
let viewerRequest: Promise<void> | null = null;

function loadDiagramXml(): Promise<string> {
  if (!xmlRequest) {
    xmlRequest = fetch(DIAGRAM_URL).then((response) => {
      if (!response.ok) {
        throw new Error(`Diagram file returned ${response.status}`);
      }
      return response.text();
    });
  }
  return xmlRequest;
}

function loadViewer(): Promise<void> {
  if (window.GraphViewer) {
    return Promise.resolve();
  }
  if (!viewerRequest) {
    viewerRequest = new Promise((resolve, reject) => {
      window.onDrawioViewerLoad = () => resolve();
      const script = document.createElement('script');
      script.src = VIEWER_SRC;
      script.async = true;
      script.onload = () => {
        if (window.GraphViewer) {
          resolve();
        }
      };
      script.onerror = () => reject(new Error('The diagram viewer did not load'));
      document.head.appendChild(script);
    });
  }
  return viewerRequest;
}

type DrawioDiagramProps = {
  page: number;
  label: string;
};

export default function DrawioDiagram({page, label}: DrawioDiagramProps): ReactNode {
  const hostRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('Loading diagram…');

  useEffect(() => {
    const host = hostRef.current;
    if (!host) {
      return undefined;
    }
    let cancelled = false;

    Promise.all([loadDiagramXml(), loadViewer()])
      .then(([xml]) => {
        if (cancelled || !host || !window.GraphViewer) {
          return;
        }
        const view = document.createElement('div');
        view.className = 'mxgraph';
        view.style.maxWidth = '100%';
        view.setAttribute(
          'data-mxgraph',
          JSON.stringify({
            xml,
            page,
            highlight: '#e06a32',
            nav: true,
            resize: true,
            responsive: true,
            'auto-fit': true,
            center: true,
            border: 16,
            toolbar: 'pages zoom lightbox',
            'toolbar-nohide': true,
            title: label,
          }),
        );
        host.replaceChildren(view);
        window.GraphViewer.createViewerForElement(view);
        setMessage('');
      })
      .catch(() => {
        if (!cancelled) {
          setMessage('The diagram could not be loaded.');
        }
      });

    return () => {
      cancelled = true;
      host.replaceChildren();
    };
  }, [label, page]);

  return (
    <figure className={styles.frame} aria-label={label}>
      {message ? <p className={styles.status}>{message}</p> : null}
      <div ref={hostRef} className={styles.host} />
    </figure>
  );
}
