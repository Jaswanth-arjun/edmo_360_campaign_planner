import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BriefForm, NEW_BRIEF_DEFAULTS } from './BriefForm';

function renderForm(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(
    <BriefForm
      mode="create"
      defaultValues={NEW_BRIEF_DEFAULTS}
      onSubmit={onSubmit}
      submitLabel="Create campaign"
    />,
  );
  return { user: userEvent.setup(), onSubmit };
}

async function fillRequiredText(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Event title'), 'Online MBA Admissions Webinar');
  await user.type(
    screen.getByLabelText('Target audience'),
    'Working professionals considering a part-time MBA',
  );
}

describe('BriefForm', () => {
  it('blocks submission and explains missing title and audience', async () => {
    const { user, onSubmit } = renderForm();

    await user.click(screen.getByRole('button', { name: /create campaign/i }));

    expect(
      await screen.findByText('Use at least 4 characters for the event title.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Describe the audience in at least 10 characters so recommendations can be tailored.',
      ),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a paid budget below $100', async () => {
    const { user, onSubmit } = renderForm();
    await fillRequiredText(user);

    const budget = screen.getByLabelText('Paid marketing budget');
    await user.clear(budget);
    await user.type(budget, '50');
    await user.click(screen.getByRole('button', { name: /create campaign/i }));

    expect(
      await screen.findByText('The paid marketing budget must be at least $100.'),
    ).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits parsed brief values when the form is valid', async () => {
    const { user, onSubmit } = renderForm();
    await fillRequiredText(user);

    await user.click(screen.getByRole('button', { name: /create campaign/i }));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      eventType: 'WEBINAR',
      program: 'ONLINE_MBA',
      eventTitle: 'Online MBA Admissions Webinar',
      targetAudience: 'Working professionals considering a part-time MBA',
      registrationGoal: 150,
      paidBudget: 4000,
    });
  });
});
