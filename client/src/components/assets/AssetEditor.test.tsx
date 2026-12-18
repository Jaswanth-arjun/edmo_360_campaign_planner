import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { GoogleSearchAdCopy, RegistrationFormContent } from '../../../../shared/src';
import { AssetEditor } from './AssetEditor';

const googleContent: GoogleSearchAdCopy = {
  headlines: ['Online MBA Webinar'],
  descriptions: ['Meet faculty and admissions at our live online event.'],
  finalUrl: 'https://example.edu/events/mba',
};

function GoogleHarness({ initial }: { initial: GoogleSearchAdCopy }) {
  const [content, setContent] = useState(initial);
  return (
    <AssetEditor
      asset={{ type: 'AD_COPY', channel: 'GOOGLE_SEARCH_ADS' }}
      content={content}
      onChange={(next) => setContent(next as GoogleSearchAdCopy)}
    />
  );
}

const formContent: RegistrationFormContent = {
  title: 'Register for the Online MBA Webinar',
  description: 'Reserve your place at our live admissions event.',
  submitLabel: 'Register',
  fields: [
    { key: 'fullName', label: 'Full name', type: 'text', required: true },
    { key: 'email', label: 'Email address', type: 'email', required: true },
  ],
  emailConsent: {
    label: 'I agree to receive event and admissions emails from Connected University.',
    required: true,
  },
};

function FormHarness({ initial }: { initial: RegistrationFormContent }) {
  const [content, setContent] = useState(initial);
  return (
    <AssetEditor
      asset={{ type: 'REGISTRATION_FORM', channel: null }}
      content={content}
      onChange={(next) => setContent(next as RegistrationFormContent)}
    />
  );
}

describe('AssetEditor', () => {
  it('counts Google headline characters and flags copy over the 30-character limit', async () => {
    const user = userEvent.setup();
    render(<GoogleHarness initial={googleContent} />);

    const headline = screen.getByLabelText('Google headline 1');
    expect(headline).toHaveValue('Online MBA Webinar');
    expect(screen.getByLabelText('Headline 1: 18 of 30 characters')).toBeInTheDocument();

    await user.clear(headline);
    await user.type(headline, 'Online MBA Admissions Webinar 2');

    expect(
      await screen.findByText(/Headline 1 is 31 characters — 1 over the 30-character limit/),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Headline 1: 31 of 30 characters')).toBeInTheDocument();
  });

  it('caps Google headlines at five', () => {
    render(
      <AssetEditor
        asset={{ type: 'AD_COPY', channel: 'GOOGLE_SEARCH_ADS' }}
        content={{
          ...googleContent,
          headlines: [
            'One headline',
            'Two headline',
            'Three headline',
            'Four headline',
            'Five headline',
          ],
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /5 headline limit reached/i })).toBeDisabled();
  });

  it('warns that approval is blocked when the email consent checkbox is removed', async () => {
    const user = userEvent.setup();
    render(<FormHarness initial={formContent} />);

    const includeConsent = screen.getByRole('checkbox', { name: /include consent checkbox/i });
    expect(includeConsent).toBeChecked();

    await user.click(includeConsent);

    expect(includeConsent).not.toBeChecked();
    expect(
      screen.getByText(/No email consent checkbox will be shown on the form. Approval is blocked/i),
    ).toBeInTheDocument();
  });
});
