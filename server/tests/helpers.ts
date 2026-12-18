import bcrypt from 'bcryptjs';
import request from 'supertest';
import type { Express } from 'express';
import type { CampaignDto, EventBriefInput, UserDto } from '../../shared/src';
import { prisma } from '../src/lib/prisma';

export const TEST_PASSWORD = 'TestPass!2026';

/** The cookie-keeping supertest agent returned by `request.agent(app)`. */
export type Agent = ReturnType<typeof request.agent>;

export const marketingUser = {
  name: 'Maya Chen',
  email: 'maya.chen@example.edu',
  role: 'MARKETING' as const,
  password: TEST_PASSWORD,
};

export const advisorUser = {
  name: 'Daniel Reyes',
  email: 'daniel.reyes@example.edu',
  role: 'ADMISSIONS_ADVISOR' as const,
  password: TEST_PASSWORD,
};

/** Empties every table and re-creates the two fictional demo users. */
export async function resetDatabase(): Promise<void> {
  await prisma.registration.deleteMany();
  await prisma.approval.deleteMany();
  await prisma.assetVersion.deleteMany();
  await prisma.asset.deleteMany();
  await prisma.launch.deleteMany();
  await prisma.campaignPlan.deleteMany();
  await prisma.recommendation.deleteMany();
  await prisma.eventBrief.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.campaign.deleteMany();
  await prisma.session.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
  await prisma.user.create({
    data: {
      name: marketingUser.name,
      email: marketingUser.email,
      role: marketingUser.role,
      passwordHash,
    },
  });
  await prisma.user.create({
    data: {
      name: advisorUser.name,
      email: advisorUser.email,
      role: advisorUser.role,
      passwordHash,
    },
  });
}

export async function loginAs(app: Express, email: string, password = TEST_PASSWORD) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').send({ email, password });
  if (response.status !== 200) {
    throw new Error(
      `Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`,
    );
  }
  return { agent, user: response.body.data.user as UserDto };
}

export async function loginMarketing(app: Express) {
  return loginAs(app, marketingUser.email);
}

export async function loginAdvisor(app: Express) {
  return loginAs(app, advisorUser.email);
}

export function futureDate(daysFromNow = 45): string {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);
}

export function makeBrief(overrides: Partial<EventBriefInput> = {}): EventBriefInput {
  return {
    eventType: 'WEBINAR',
    program: 'ONLINE_MBA',
    eventTitle: 'Online MBA Admissions Webinar',
    eventDate: futureDate(45),
    eventTime: '18:00',
    targetAudience:
      'Working professionals with at least three years of experience who are considering a part-time MBA',
    registrationGoal: 150,
    paidBudget: 4000,
    ...overrides,
  };
}

export async function createCampaign(agent: Agent, overrides: Partial<EventBriefInput> = {}) {
  const response = await agent.post('/api/campaigns').send(makeBrief(overrides)).expect(201);
  return response.body.data as CampaignDto;
}

export async function createCampaignWithRecommendations(
  agent: Agent,
  overrides: Partial<EventBriefInput> = {},
) {
  const campaign = await createCampaign(agent, overrides);
  const response = await agent.post(`/api/campaigns/${campaign.id}/recommendations`).expect(201);
  return response.body.data as CampaignDto;
}

/** Creates a campaign, generates recommendations, approves the plan and generates all assets. */
export async function createCampaignWithAssets(
  agent: Agent,
  overrides: Partial<EventBriefInput> = {},
) {
  const draft = await createCampaignWithRecommendations(agent, overrides);
  await agent.post(`/api/campaigns/${draft.id}/approve-plan`).expect(200);
  const response = await agent.post(`/api/campaigns/${draft.id}/assets/generate`).expect(201);
  return response.body.data as CampaignDto;
}

/** Approves every asset on a campaign and returns the refreshed campaign. */
export async function approveAllAssets(agent: Agent, campaign: CampaignDto) {
  for (const asset of campaign.assets) {
    await agent.post(`/api/assets/${asset.id}/approve`).expect(200);
  }
  const response = await agent.get(`/api/campaigns/${campaign.id}`).expect(200);
  return response.body.data as CampaignDto;
}

export function recommendationsPayload(campaign: CampaignDto) {
  return {
    recommendations: campaign.recommendations.map((rec) => ({
      id: rec.id,
      isSelected: rec.isSelected,
      allocatedBudgetCents: rec.allocatedBudgetCents,
    })),
  };
}
