import type {ReactNode} from 'react';
import styles from './styles.module.css';

type Card = {
  title: string;
  detail: string;
};

const clients: Card[] = [
  {
    title: 'Your app',
    detail: 'A product you build on top of these agents.',
  },
  {
    title: 'Claude & Cursor',
    detail: 'Connect through MCP.',
  },
];

const connectors: Card[] = [
  {
    title: 'REST APIs',
    detail: 'Your app calls Genie One, a parent agent, or one domain agent.',
  },
  {
    title: 'MCP',
    detail: 'Claude and Cursor. Point it at one domain agent, or at Genie One.',
  },
];

const domains: Card[] = [
  {
    title: 'Marketing & growth',
    detail: 'Engagement, campaigns',
  },
  {
    title: 'Finance & revenue',
    detail: 'Bookings, payments',
  },
  {
    title: 'Customer experience',
    detail: 'Support, reviews',
  },
  {
    title: 'Supply & operations',
    detail: 'Inventory, fulfillment',
  },
];

const resources = ['Instructions', 'Tables', 'SQL functions', 'Examples'];

const warehouse: Card[] = [
  {title: 'Tables', detail: 'Curated gold tables'},
  {title: 'Views', detail: 'Reporting views'},
  {title: 'Data model', detail: 'Facts, dimensions, marts'},
];

const knowledge = [
  {
    title: 'Modeled',
    detail: 'Metric views, domains, pages, curated agents',
  },
  {
    title: 'Learned',
    detail: 'Dashboards, query history, BI tools',
  },
];

function Cards({items, tone}: {items: Card[]; tone?: 'inverse'}): ReactNode {
  return (
    <ul className={tone === 'inverse' ? styles.cardsInverse : styles.cards} data-count={items.length}>
      {items.map((item) => (
        <li key={item.title}>
          <strong>{item.title}</strong>
          <span>{item.detail}</span>
        </li>
      ))}
    </ul>
  );
}

export default function DomainArchitecture(): ReactNode {
  return (
    <figure className={styles.board} aria-label="Domain agent architecture">
      <p className={styles.kicker}>Architecture</p>
      <p className={styles.title}>From a question to governed data, layer by layer</p>
      <div className={styles.layout}>
        <div className={styles.spine}>
            <div className={`${styles.band} ${styles.bandExperience}`} />
            <div className={`${styles.band} ${styles.bandConnectors}`} />
            <div className={`${styles.band} ${styles.bandRouting}`} />
            <div className={`${styles.band} ${styles.bandDomains}`} />
            <div className={`${styles.band} ${styles.bandContext}`} />
            <div className={`${styles.band} ${styles.bandData}`} />
            <div className={`${styles.band} ${styles.bandObserve}`} />
            <div className={styles.catalog}>
              <div className={styles.catalogLabel}>Unity Catalog</div>
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelExperience}`}>Experience</div>
            <div className={`${styles.frontSlot} ${styles.slotExperience}`}>
              <Cards items={clients} />
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelConnectors}`}>Connectors</div>
            <div className={`${styles.frontSlot} ${styles.slotConnectors}`}>
              <Cards items={connectors} />
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelRouting}`}>Routing</div>
            <div className={`${styles.frontSlot} ${styles.slotRouting}`}>
              <div className={styles.overview}>
                <strong>Parent agent</strong>
                <span>Agent mode only. Up to 50 subagents, 5 levels. It cannot read their tables.</span>
                <ul className={styles.resources}>
                  <li>
                    <strong>Instructions</strong>
                  </li>
                  <li>
                    <strong>Subagents</strong>
                  </li>
                </ul>
              </div>
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelDomains}`}>Domain agents</div>
            <div className={`${styles.frontSlot} ${styles.slotDomains}`}>
              <Cards items={domains} tone="inverse" />
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelContext}`}>Agent context</div>
            <div className={`${styles.frontSlot} ${styles.slotContext}`}>
              <div className={styles.contextBody}>
                <div className={styles.ontology}>
                  <strong>Genie ontology</strong>
                  <ul className={styles.knowledge}>
                    {knowledge.map((item) => (
                      <li key={item.title}>
                        <em>{item.title}</em>
                        <span>{item.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={styles.independent}>
                  <strong>Independent Genie</strong>
                  <span>Configured separately on each Genie.</span>
                  <ul className={styles.resources}>
                    {resources.map((item) => (
                      <li key={item}>
                        <strong>{item}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelData}`}>Data</div>
            <div className={`${styles.frontSlot} ${styles.slotData}`}>
              <Cards items={warehouse} />
            </div>
            <div className={`${styles.label} ${styles.frontLabel} ${styles.labelObserve}`}>
              Observ
              <br />
              ability
            </div>
            <div className={`${styles.frontSlot} ${styles.slotObserve}`}>
              <div className={styles.wide}>
                <strong>Traces and benchmarks</strong>
                <span>Genie One traces in Unity Catalog. Benchmarks on each agent.</span>
              </div>
            </div>
            <div className={styles.rail}>
              <div className={styles.railHead}>
                <strong>Genie One</strong>
                <ul className={styles.surfaces}>
                  <li>Chat</li>
                  <li>Docs</li>
                  <li>Mobile</li>
                  <li>Slack</li>
                </ul>
                <span className={styles.same}>One product</span>
                <span>Finds one agent.</span>
              </div>
              <div className={styles.railDomains}>
                <span>
                  <em>Direct</em>
                  Domain agents
                </span>
              </div>
              <div className={styles.railOntology}>
                <span>
                  <em>Direct</em>
                  Ontology
                </span>
              </div>
            </div>
        </div>
      </div>
      <figcaption className={styles.credit}>© {new Date().getFullYear()} Shantanu Khond · Fulztech</figcaption>
    </figure>
  );
}
