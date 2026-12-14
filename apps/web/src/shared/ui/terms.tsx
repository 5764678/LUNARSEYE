import { GLOSSARY, GLOSSARY_GROUPS, TAG_LEGEND } from "@/shared/copy/glossary";

import "./answers.css";

/**
 * "Terms": the one visible glossary, the same on every page. A native <details>, so it works
 * on touch (a hover title does not), by keyboard and without JavaScript. First the legend for
 * the evidence tags beside every number, then the words grouped by topic.
 */
export function Terms() {
  return (
    <details className="terms">
      <summary>
        <span>Terms and tags</span>
        <span className="dim"> · what the words and tags mean</span>
      </summary>
      <div className="terms-body">
        <section aria-labelledby="terms-tags">
          <h2 id="terms-tags" className="terms-h">
            Tags beside the numbers
          </h2>
          <p className="dim small">
            Every number carries the kind of evidence behind it. Tap a tag, or any number with a dotted underline, to see
            the source, the method and the limits.
          </p>
          <ul className="tag-legend">
            {TAG_LEGEND.map((row) => (
              <li key={row.tag}>
                {row.kind === "none" ? (
                  <span className="nc">{row.tag}</span>
                ) : (
                  <span className={`ev ev-${row.kind}`}>{row.tag}</span>
                )}
                <span>{row.meaning}</span>
              </li>
            ))}
          </ul>
        </section>
        {GLOSSARY_GROUPS.map((group) => (
          <section key={group} aria-labelledby={`terms-${group.replace(/\W+/g, "-")}`}>
            <h2 id={`terms-${group.replace(/\W+/g, "-")}`} className="terms-h">
              {group}
            </h2>
            <dl className="terms-list">
              {GLOSSARY.filter((entry) => entry.group === group).map((entry) => (
                <div key={entry.id}>
                  <dt>{entry.term}</dt>
                  <dd>{entry.definition}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </details>
  );
}
