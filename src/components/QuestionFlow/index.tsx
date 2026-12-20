import type {ReactNode} from 'react';
import styles from './styles.module.css';

const lanes = [
  {
    who: 'Genie One',
    whoDetail: 'Chat, documents, mobile, Slack',
    how: 'No connector',
    howDetail: 'The client and the route are the same product',
    where: 'Genie One',
    whereDetail: 'Finds one agent, or searches data assets. Reads the ontology.',
  },
  {
    who: 'Your app',
    whoDetail: 'A product you build',
    how: 'REST',
    howDetail: 'Genie One API, or the Agent mode API',
    where: 'Genie One, a parent, or one agent',
    whereDetail: 'A parent agent asks its subagents in Agent mode. It cannot read their tables.',
  },
  {
    who: 'Claude & Cursor',
    whoDetail: 'And other MCP clients',
    how: 'MCP',
    howDetail: 'Genie One MCP, or one agent’s MCP',
    where: 'Genie One, or one domain agent',
    whereDetail: 'Gateway guardrails apply to Genie One. On an agent, instructions do the refusing.',
  },
];

export default function QuestionFlow(): ReactNode {
  return (
    <figure className={styles.board} aria-label="How a question moves">
      <ol className={styles.flow}>
        <li>
          <div className={styles.step}>Path</div>
          <div className={styles.lanes}>
            {lanes.map((lane) => (
              <div className={styles.lane} key={lane.who}>
                <div className={styles.card}>
                  <strong>{lane.who}</strong>
                  <span>{lane.whoDetail}</span>
                </div>
                <div className={styles.arrow} aria-hidden="true" />
                <div className={styles.card}>
                  <strong>{lane.how}</strong>
                  <span>{lane.howDetail}</span>
                </div>
                <div className={styles.arrow} aria-hidden="true" />
                <div className={`${styles.card} ${styles.where}`}>
                  <strong>{lane.where}</strong>
                  <span>{lane.whereDetail}</span>
                </div>
              </div>
            ))}
          </div>
        </li>
        <li>
          <div className={styles.step}>Answer</div>
          <div className={styles.merge}>
            <strong>The agent writes SQL</strong>
            <span>From its instructions and examples, and from the ontology.</span>
          </div>
        </li>
        <li>
          <div className={styles.step}>Keep</div>
          <div className={styles.keep}>
            <div className={styles.card}>
              <strong>Genie One trace</strong>
              <span>Prompt, response, cited assets, tools, and duration. Agent chats are not in this table.</span>
            </div>
            <div className={styles.card}>
              <strong>Benchmarks</strong>
              <span>Up to 500 questions on each agent, with the result you expect.</span>
            </div>
          </div>
        </li>
      </ol>
    </figure>
  );
}
