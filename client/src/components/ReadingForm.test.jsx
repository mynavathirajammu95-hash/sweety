import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import ReadingForm from './ReadingForm';
import { ApiError } from '../api';

const PAST_DATE = '2026-10-15';

function setup(onSubmit = vi.fn().mockResolvedValue()) {
  const user = userEvent.setup();
  render(<ReadingForm defaultDate={PAST_DATE} onSubmit={onSubmit} />);
  return {
    user,
    onSubmit,
    slot: screen.getByLabelText(/time slot/i),
    value: screen.getByLabelText(/glucose/i),
    date: screen.getByLabelText(/date/i),
    submit: screen.getByRole('button', { name: /add reading/i }),
  };
}

test('shows an error when the value is empty', async () => {
  const { user, slot, submit, onSubmit } = setup();
  await user.selectOptions(slot, 'after_lunch');
  await user.click(submit);

  expect(screen.getByText('Please enter a glucose value.')).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('shows an error when the value is out of range', async () => {
  const { user, slot, value, submit, onSubmit } = setup();
  await user.selectOptions(slot, 'after_lunch');
  await user.type(value, '700');
  await user.click(submit);

  expect(screen.getByText('Value must be between 40 and 600 mg/dl.')).toBeInTheDocument();
  expect(onSubmit).not.toHaveBeenCalled();
});

test('shows an error for a future date', async () => {
  const { user, slot, value, date, submit } = setup();
  await user.clear(date);
  await user.type(date, '2999-01-01');
  await user.selectOptions(slot, 'after_lunch');
  await user.type(value, '120');
  await user.click(submit);

  expect(screen.getByText('Date cannot be in the future.')).toBeInTheDocument();
});

test('submits a valid reading as a number', async () => {
  const { user, slot, value, submit, onSubmit } = setup();
  await user.selectOptions(slot, 'after_lunch');
  await user.type(value, '135');
  await user.click(submit);

  expect(onSubmit).toHaveBeenCalledWith({ reading_date: PAST_DATE, slot: 'after_lunch', value: 135 });
});

test('shows the server message when the slot is already taken', async () => {
  const onSubmit = vi
    .fn()
    .mockRejectedValue(new ApiError('You already have an After lunch reading for this date.', 409));
  const { user, slot, value, submit } = setup(onSubmit);
  await user.selectOptions(slot, 'after_lunch');
  await user.type(value, '135');
  await user.click(submit);

  expect(await screen.findByRole('alert')).toHaveTextContent('You already have an After lunch reading for this date.');
});
