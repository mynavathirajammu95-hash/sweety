import { useState } from 'react';
import { SLOTS, MIN_VALUE, MAX_VALUE, todayString } from '../constants';
import { validateReadingForm } from '../validation';

/**
 * Add or edit one reading.
 * - `initial`  existing reading when editing (or undefined when adding)
 * - `defaultDate`  date to pre-fill when adding
 * - `onSubmit(values)`  async; throw an ApiError to show the server's message
 * - `onCancel`  shown only when editing
 */
export default function ReadingForm({ initial, defaultDate, onSubmit, onCancel }) {
  const isEdit = Boolean(initial);
  const [values, setValues] = useState({
    reading_date: initial?.reading_date || defaultDate || todayString(),
    slot: initial?.slot || '',
    value: initial?.value ?? '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  function update(field) {
    return (e) => setValues({ ...values, [field]: e.target.value });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');

    const found = validateReadingForm(values);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      await onSubmit({ ...values, value: Number(values.value) });
      if (!isEdit) setValues({ ...values, slot: '', value: '' });
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="reading-form" onSubmit={handleSubmit} noValidate aria-label={isEdit ? 'Edit reading' : 'Add reading'}>
      <div className="row">
        <label>
          Date
          <input type="date" value={values.reading_date} max={todayString()} onChange={update('reading_date')} />
          {errors.reading_date && <span className="field-error">{errors.reading_date}</span>}
        </label>

        <label>
          Time slot
          <select value={values.slot} onChange={update('slot')}>
            <option value="">Choose…</option>
            {SLOTS.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
          {errors.slot && <span className="field-error">{errors.slot}</span>}
        </label>

        <label>
          Glucose (mg/dl)
          <input
            type="number"
            inputMode="numeric"
            min={MIN_VALUE}
            max={MAX_VALUE}
            step="1"
            value={values.value}
            onChange={update('value')}
            placeholder="e.g. 120"
          />
          {errors.value && <span className="field-error">{errors.value}</span>}
        </label>
      </div>

      {serverError && !Object.keys(errors).length && (
        <p className="error" role="alert">
          {serverError}
        </p>
      )}

      <div className="actions">
        <button type="submit" disabled={saving}>
          {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Add reading'}
        </button>
        {isEdit && (
          <button type="button" className="secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
