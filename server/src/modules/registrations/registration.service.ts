import type { RegistrationFormContent } from '../../../../shared/src';
import { registrationSubmissionSchema } from '../../../../shared/src';
import { conflict, notFound, unprocessable } from '../../lib/http-error';
import { parseJsonColumn } from '../../lib/json';
import { prisma } from '../../lib/prisma';

export interface RegistrationResult {
  registrationId: string;
  source: 'PREVIEW' | 'LAUNCHED';
  message: string;
}

/**
 * Captures a submission from the generated registration form. The form's own
 * configuration decides which fields are required. Submissions before launch
 * are stored as PREVIEW captures so the form can be exercised safely.
 */
export async function submitRegistration(
  campaignId: string,
  body: unknown,
): Promise<RegistrationResult> {
  const parsed = registrationSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    throw unprocessable(
      'VALIDATION_ERROR',
      'Check the registration form and try again.',
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.') || 'form',
        message: issue.message,
      })),
    );
  }

  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { assets: { where: { type: 'REGISTRATION_FORM' } } },
  });
  if (!campaign) {
    throw notFound('That campaign could not be found.', 'CAMPAIGN_NOT_FOUND');
  }
  const formAsset = campaign.assets[0];
  if (!formAsset) {
    throw conflict(
      'FORM_NOT_AVAILABLE',
      'The registration form has not been generated for this campaign yet.',
    );
  }
  const content = parseJsonColumn<RegistrationFormContent | null>(formAsset.contentJson, null);
  if (!content || !Array.isArray(content.fields)) {
    throw conflict('FORM_NOT_AVAILABLE', 'The registration form content is unavailable.');
  }
  if (!content.emailConsent || content.emailConsent.required !== true) {
    throw unprocessable(
      'EMAIL_CONSENT_MISSING',
      'This form cannot accept registrations because its required email consent field is missing.',
    );
  }

  const input = parsed.data;
  const values: Record<string, string> = {
    fullName: input.fullName,
    email: input.email,
    phone: input.phone ?? '',
    programInterest: input.programInterest ?? '',
  };
  const details: Array<{ path: string; message: string }> = [];
  for (const field of content.fields) {
    const value = (values[field.key] ?? '').trim();
    if (field.required && !value) {
      details.push({ path: field.key, message: `${field.label} is required.` });
      continue;
    }
    if (
      field.key === 'programInterest' &&
      value &&
      field.options?.length &&
      !field.options.includes(value)
    ) {
      details.push({ path: field.key, message: 'Choose a valid program of interest.' });
    }
  }
  if (details.length > 0) {
    throw unprocessable('VALIDATION_ERROR', 'Check the highlighted registration fields.', details);
  }

  const hasField = (key: string) => content.fields.some((field) => field.key === key);
  const source: RegistrationResult['source'] =
    campaign.status === 'LAUNCHED' ? 'LAUNCHED' : 'PREVIEW';
  const registration = await prisma.registration.create({
    data: {
      campaignId,
      formAssetId: formAsset.id,
      fullName: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: hasField('phone') ? input.phone?.trim() || null : null,
      programInterest: hasField('programInterest') ? input.programInterest?.trim() || null : null,
      consentGiven: true,
      source,
    },
  });

  return {
    registrationId: registration.id,
    source,
    message:
      source === 'LAUNCHED'
        ? `Registration recorded for ${input.fullName.trim()}. A confirmation would be sent to ${input.email.trim().toLowerCase()}.`
        : 'Preview registration captured. In a live launch this submission would be sent to the admissions CRM.',
  };
}
