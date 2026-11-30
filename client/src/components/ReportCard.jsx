import { formatDate } from '../constants';

function rangeText({ from, to }) {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

/** Shows highest, lowest, average and count for one report, or a friendly empty state. */
export default function ReportCard({ title, report, children }) {
  const { stats, range } = report;

  return (
    <section className="card report">
      <h3>{title}</h3>
      <p className="muted small">{rangeText(range)}</p>

      {stats.count === 0 ? (
        <p className="empty">No readings for this period yet. Add one to see your report.</p>
      ) : (
        <dl className="stats">
          <div>
            <dt>Highest</dt>
            <dd>{stats.highest}</dd>
          </div>
          <div>
            <dt>Lowest</dt>
            <dd>{stats.lowest}</dd>
          </div>
          <div>
            <dt>Average</dt>
            <dd>{stats.average.toFixed(1)}</dd>
          </div>
          <div>
            <dt>Readings</dt>
            <dd>{stats.count}</dd>
          </div>
        </dl>
      )}
      {stats.count > 0 && <p className="muted small">All values in mg/dl</p>}
      {children}
    </section>
  );
}
