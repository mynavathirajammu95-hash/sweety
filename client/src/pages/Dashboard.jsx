import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../AuthContext';
import { formatDate, todayString } from '../constants';
import ReadingForm from '../components/ReadingForm';
import ReportCard from '../components/ReportCard';
import GlucoseChart from '../components/GlucoseChart';

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [date, setDate] = useState(todayString());
  const [report, setReport] = useState(null);
  const [chart, setChart] = useState([]);
  const [editing, setEditing] = useState(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      setLoadError('');
      const [reportRes, chartRes] = await Promise.all([api.getReports(date), api.getChart(date)]);
      setReport(reportRes);
      setChart(chartRes.readings);
    } catch (err) {
      setLoadError(err.message);
    }
  }, [date]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(values) {
    await api.createReading(values);
    // Jump to the day the reading was added for, so the user sees it
    if (values.reading_date !== date) setDate(values.reading_date);
    else await load();
  }

  async function handleUpdate(values) {
    await api.updateReading(editing.id, values);
    setEditing(null);
    if (values.reading_date !== date) setDate(values.reading_date);
    else await load();
  }

  async function handleDelete(reading) {
    if (!window.confirm(`Delete the ${reading.slot_label} reading (${reading.value} mg/dl)?`)) return;
    try {
      await api.deleteReading(reading.id);
      await load();
    } catch (err) {
      setLoadError(err.message);
    }
  }

  const dailyReadings = report?.daily.readings || [];

  return (
    <main className="dashboard">
      <header className="topbar">
        <h1 className="brand">Sweety</h1>
        <div>
          <span className="muted">Hi, {user.name}</span>
          <button className="link" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <div className="date-picker">
        <label>
          Selected date
          <input type="date" value={date} max={todayString()} onChange={(e) => e.target.value && setDate(e.target.value)} />
        </label>
        {date !== todayString() && (
          <button className="secondary" onClick={() => setDate(todayString())}>
            Today
          </button>
        )}
      </div>

      {loadError && (
        <p className="error" role="alert">
          {loadError}
        </p>
      )}

      <section className="card">
        <h2>{editing ? 'Edit reading' : 'Add a reading'}</h2>
        {editing ? (
          <ReadingForm key={editing.id} initial={editing} onSubmit={handleUpdate} onCancel={() => setEditing(null)} />
        ) : (
          <ReadingForm key={date} defaultDate={date} onSubmit={handleAdd} />
        )}
      </section>

      {report && (
        <div className="reports">
          <ReportCard title="Daily report" report={report.daily}>
            {dailyReadings.length > 0 && (
              <table className="readings">
                <thead>
                  <tr>
                    <th>Slot</th>
                    <th>mg/dl</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {dailyReadings.map((r) => (
                    <tr key={r.id}>
                      <td>{r.slot_label}</td>
                      <td>{r.value}</td>
                      <td className="row-actions">
                        <button className="link" onClick={() => setEditing(r)}>
                          Edit
                        </button>
                        <button className="link danger" onClick={() => handleDelete(r)}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </ReportCard>
          <ReportCard title="Month-to-date" report={report.monthToDate} />
          <ReportCard title="Last month" report={report.monthly} />
        </div>
      )}

      <section className="card">
        <h2>This month so far</h2>
        <p className="muted small">Readings from 1st of the month to {formatDate(date)}</p>
        <GlucoseChart readings={chart} />
      </section>
    </main>
  );
}
