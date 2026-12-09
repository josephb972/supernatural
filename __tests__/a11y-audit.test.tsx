/**
 * Accessibility audit, run on every screen in CI. Checks what a screen reader user and a
 * one-thumb user meet: every interactive element has a name and a 48dp target, and every screen
 * has headings. (Contrast is checked in src/ui/contrast.test.ts, house rules in static-audit.)
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Pressable, Text, TextInput } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { CheckInScreen } from '@/features/checkin';
import { FlareHome } from '@/features/flare/FlareHome';
import { EvidenceScreen, PatternsScreen } from '@/features/insights';
import { PainLogScreen } from '@/features/pain';
import { ClinicianScreen, LockProvider, PassportScreen, SummaryScreen } from '@/features/passport';
import { PlanScreen } from '@/features/plan';
import { CalendarExplainerScreen } from '@/features/plan/CalendarExplainerScreen';
import { NotificationProvider, RemindersScreen } from '@/features/reminders';
import { fakeNotifications } from '@/features/reminders/testing';
import { TodayScreen } from '@/features/today/TodayScreen';
import { CalendarProvider } from '@/lib/calendar/context';
import { fakeCalendar } from '@/lib/calendar/testing';
import { PlatformProvider } from '@/lib/platform/context';
import { fakeAuth, fakePdf } from '@/lib/platform/testing';
import { RepositoriesProvider } from '@/lib/repositories';
import { ThemeProvider, type ThemeMode } from '@/ui';
import { auditScreen, headings } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 15, 0).getTime();
const TODAY = '2026-12-06';
const at = (h: number) => new Date(2026, 11, 6, h).getTime();

async function world() {
  const { repos } = await createTestRepos();
  await repos.profile.save({
    fullName: 'Sample Person',
    dateOfBirth: '1990-04-02',
    countryCode: 'GB',
  });
  await repos.settings.setBool('passport.lock', false);
  await repos.checkIns.save({
    day: TODAY,
    energy: 3,
    body: 3,
    mind: 3,
    sleepHours: 6,
    notes: null,
  });
  await repos.checkIns.save({
    day: '2026-12-05',
    energy: 2,
    body: 2,
    mind: 2,
    sleepHours: 4,
    notes: null,
  });
  for (const [day, h, s] of [
    ['2026-12-05', 10, 8],
    ['2026-12-04', 14, 7],
    ['2026-12-03', 14, 6],
  ] as const) {
    await repos.painEntries.create({
      occurredAt: new Date(`${day}T${h}:00:00`).getTime(),
      strength: s,
      regions: [{ region: 'shoulder_right', strength: null }],
      note: 'sample',
    });
  }
  await repos.conditions.add({
    name: 'Sample condition',
    kind: 'physical',
    sinceYear: 2015,
    note: null,
  });
  await repos.conditions.add({
    name: 'Sample mind condition',
    kind: 'mental',
    sinceYear: null,
    note: null,
  });
  await repos.medications.add({
    name: 'Sample medicine',
    dose: '10 mg',
    scheduleNote: 'Morning',
    prescriber: null,
    active: true,
  });
  await repos.allergies.add({ substance: 'Sample allergen', reaction: 'Rash' });
  await repos.clinicians.add({
    name: 'Dr Example',
    speciality: 'Rheumatology',
    practice: null,
    phone: null,
    nextVisitDay: null,
  });
  await repos.emergencyContacts.add({
    name: 'Sam',
    relationship: 'friend',
    phone: '07700 900123',
    sortOrder: 0,
  });
  await repos.planItems.create({
    title: 'Physio call',
    kind: 'event',
    day: TODAY,
    costPoints: 5,
    startAt: at(16),
    endAt: at(17),
  });
  await repos.planItems.create({
    title: 'Admin',
    kind: 'task',
    day: TODAY,
    costPoints: 4,
    startAt: at(18),
    endAt: at(19),
  });
  await repos.planItems.create({
    title: 'Medication',
    kind: 'medication',
    day: TODAY,
    costPoints: 1,
    essential: true,
    startAt: at(9),
  });
  await repos.dayPlans.save({ day: '2026-12-02', mode: 'full', budget: 16, reasoning: '' });
  return repos;
}

let themeMode: ThemeMode = 'light';

async function show(ui: (repos: Awaited<ReturnType<typeof world>>) => ReactNode) {
  const repos = await world();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <CalendarProvider port={fakeCalendar('undetermined')}>
        <PlatformProvider auth={fakeAuth()} pdf={fakePdf()}>
          <LockProvider>
            <NotificationProvider port={fakeNotifications()}>
              <ThemeProvider mode={themeMode}>{ui(repos)}</ThemeProvider>
            </NotificationProvider>
          </LockProvider>
        </PlatformProvider>
      </CalendarProvider>
    </RepositoriesProvider>,
  );
  return repos;
}

const noop = () => {};

const SCREENS: [
  string,
  (r: Awaited<ReturnType<typeof world>>) => ReactNode,
  () => Promise<void>,
][] = [
  [
    'Check-in',
    () => <CheckInScreen onDone={noop} />,
    async () => void (await screen.findByRole('header', { name: 'How are you today?' })),
  ],
  [
    'Today (flare offer)',
    () => (
      <TodayScreen
        onCheckIn={noop}
        onOpenPlan={noop}
        onOpenReminders={noop}
        onOpenSettings={noop}
        onLogPain={noop}
      />
    ),
    async () => void (await screen.findByRole('switch', { name: 'Flare mode' })),
  ],
  [
    'Flare mode',
    () => <FlareHome onLogPain={noop} onLeave={noop} />,
    async () => void (await screen.findByRole('button', { name: 'Log pain' })),
  ],
  [
    'Plan',
    () => <PlanScreen onOpenCheckIn={noop} onOpenCalendar={noop} />,
    async () => void (await screen.findByText(/Rebuilt for a/)),
  ],
  [
    'Pain log',
    () => <PainLogScreen onClose={noop} />,
    async () => void (await screen.findByRole('button', { name: /Same as last time/ })),
  ],
  [
    'Pain log (simple)',
    () => <PainLogScreen simple onClose={noop} />,
    async () => void (await screen.findByRole('button', { name: /Same as last time/ })),
  ],
  [
    'Patterns',
    () => <PatternsScreen onOpenEvidence={noop} />,
    async () => void (await screen.findByRole('image')),
  ],
  [
    'Evidence',
    () => <EvidenceScreen title="x" days={['2026-12-05']} onClose={noop} />,
    async () => void (await screen.findByText('Saturday 5 December')),
  ],
  [
    'Passport',
    () => <PassportScreen onShare={noop} onClinician={noop} />,
    async () => void (await screen.findByLabelText('Name: Sample Person')),
  ],
  [
    'Summary',
    () => <SummaryScreen onClose={noop} />,
    async () => void (await screen.findByRole('button', { name: 'Create and share PDF' })),
  ],
  [
    'Clinician mode',
    () => <ClinicianScreen onClose={noop} />,
    async () => void (await screen.findByLabelText('Name: Sample Person')),
  ],
  [
    'Calendar explainer',
    () => <CalendarExplainerScreen onDone={noop} />,
    async () => void (await screen.findByRole('button', { name: 'Allow calendar access' })),
  ],
  [
    'Reminders',
    () => <RemindersScreen />,
    async () => void (await screen.findByText('Sample medicine')),
  ],
];

describe.each(['light', 'evening'] as const)('%s theme', (mode) => {
  beforeEach(() => {
    themeMode = mode;
  });
  afterAll(() => {
    themeMode = 'light';
  });

  describe.each(SCREENS)('%s', (_name, ui, ready) => {
    it('has a name and a 48dp target on every interactive element, and headings', async () => {
      await show(ui);
      await ready();
      expect(auditScreen()).toEqual([]);
      expect(headings().length).toBeGreaterThan(0);
    });
  });
});

describe('screens in other states', () => {
  it('Passport, Full history with the add form open', async () => {
    await show(() => <PassportScreen onShare={noop} onClinician={noop} />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Full history' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Add condition' }));
    await screen.findByLabelText('Condition');
    expect(auditScreen()).toEqual([]);
  });

  it('Pain log with the region list, details and time options open', async () => {
    await show(() => <PainLogScreen onClose={noop} />);
    await fireEvent.press(
      await screen.findByRole('button', { name: 'Choose from a list instead' }),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Add details' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Change time' }));
    expect(auditScreen()).toEqual([]);
  });

  it('Plan after switching to Rest (moved list and undo buttons)', async () => {
    await show(() => <PlanScreen onOpenCheckIn={noop} />);
    await fireEvent.press(await screen.findByRole('radio', { name: 'Rest' }));
    await screen.findByText('Moved, not lost');
    expect(auditScreen()).toEqual([]);
  });

  it('Plan add-item form', async () => {
    await show(() => <PlanScreen onOpenCheckIn={noop} />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Add something to today' }));
    expect(auditScreen()).toEqual([]);
  });

  it('Flare tools: medication, rest timer, breathing', async () => {
    await show(() => <FlareHome onLogPain={noop} onLeave={noop} />);
    for (const [open, ready] of [
      ['Take medication', 'I took Sample medicine'],
      ['Rest timer', '10 minutes'],
      ['Breathing exercise', 'Start'],
    ] as const) {
      await fireEvent.press(await screen.findByRole('button', { name: open }));
      await screen.findByRole('button', { name: ready });
      expect(auditScreen()).toEqual([]);
      await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    }
  });

  it('Reminders with a time added', async () => {
    await show(() => <RemindersScreen />);
    await fireEvent.changeText(
      await screen.findByLabelText('Time (24-hour, like 08:30) for Sample medicine'),
      '08:30',
    );
    await fireEvent.press(
      screen.getByRole('button', { name: 'Add a reminder time for Sample medicine' }),
    );
    await waitFor(() => expect(screen.getByText('08:30')).toBeTruthy());
    expect(auditScreen()).toEqual([]);
  });
});

describe('the audit itself', () => {
  it('catches an unnamed control, a tiny target and an unlabelled field', async () => {
    await render(
      <>
        <Pressable accessibilityRole="button" style={{ minHeight: 30 }}>
          <Text>Tiny</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={{ minHeight: 48 }} />
        {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-descriptors */}
        <TextInput value="" style={{ minHeight: 48 }} />
      </>,
    );
    const rules = auditScreen().map((f) => `${f.role}:${f.rule}`);
    expect(rules).toEqual(expect.arrayContaining(['button:size', 'button:name', 'textbox:name']));
  });
});
