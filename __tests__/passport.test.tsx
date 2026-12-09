import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, Linking } from 'react-native';
import type { ReactNode } from 'react';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import {
  ClinicianScreen,
  LockProvider,
  PassportGate,
  PassportScreen,
  SummaryScreen,
} from '@/features/passport';
import {
  getLockEnabled,
  getQuestions,
  loadSummaryData,
  saveQuestions,
} from '@/features/passport/data';
import { PlatformProvider } from '@/lib/platform/context';
import { fakeAuth, fakePdf, type FakeAuth, type FakePdf } from '@/lib/platform/testing';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW = new Date(2026, 11, 6, 20, 0).getTime();
type Repos = Awaited<ReturnType<typeof createTestRepos>>['repos'];

async function seed(r: Repos) {
  await r.profile.save({ fullName: 'Sample Person', dateOfBirth: '1990-04-02', countryCode: 'GB' });
  await r.conditions.add({
    name: 'Sample condition A',
    kind: 'physical',
    sinceYear: 2015,
    note: null,
  });
  await r.conditions.add({
    name: 'Sample condition B',
    kind: 'mental',
    sinceYear: null,
    note: 'Worse on heavy days',
  });
  await r.medications.add({
    name: 'Sample medicine',
    dose: '10 mg',
    scheduleNote: 'Morning',
    prescriber: 'Dr Example',
    active: true,
  });
  await r.allergies.add({ substance: 'Sample allergen', reaction: 'Rash' });
  await r.clinicians.add({
    name: 'Dr Example',
    speciality: 'Rheumatology',
    practice: null,
    phone: null,
    nextVisitDay: null,
  });
  await r.emergencyContacts.add({
    name: 'Sam',
    relationship: 'friend',
    phone: '07700 900123',
    sortOrder: 0,
  });
  await r.painEntries.create({
    occurredAt: NOW - 3_600_000,
    strength: 7,
    regions: [{ region: 'shoulder_right', strength: null }],
  });
}

interface Opts {
  auth?: FakeAuth | null;
  pdf?: FakePdf | null;
  seeded?: boolean;
  lockOff?: boolean;
}

async function mount(ui: ReactNode, o: Opts = {}) {
  const { repos } = await createTestRepos();
  if (o.seeded !== false) await seed(repos);
  if (o.lockOff) await repos.settings.setBool('passport.lock', false);
  const auth = o.auth === undefined ? fakeAuth() : o.auth;
  const pdf = o.pdf === undefined ? fakePdf() : o.pdf;
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <PlatformProvider auth={auth} pdf={pdf}>
        <LockProvider>{ui}</LockProvider>
      </PlatformProvider>
    </RepositoriesProvider>,
  );
  return { repos, auth, pdf };
}

const passport = (o: Opts = {}) => {
  const onShare = jest.fn();
  const onClinician = jest.fn();
  return mount(
    <PassportGate>
      <PassportScreen onShare={onShare} onClinician={onClinician} />
    </PassportGate>,
    o,
  ).then((r) => ({ ...r, onShare, onClinician }));
};

describe('passport lock', () => {
  it('asks for biometrics on arrival and opens when they succeed', async () => {
    const { auth } = await passport();
    expect(await screen.findByRole('header', { name: 'Medical passport' })).toBeTruthy();
    expect((auth as FakeAuth).prompts).toEqual(['Unlock your medical passport']);
  });

  it('stays locked kindly when it fails, and lets her try again', async () => {
    const auth = fakeAuth({ succeed: false });
    await passport({ auth });
    expect(await screen.findByRole('header', { name: 'Your passport is locked' })).toBeTruthy();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Not unlocked. You can try again whenever you like.',
    );
    expect(screen.queryByText('Sample Person')).toBeNull();
    auth.succeed = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Unlock' }));
    expect(await screen.findByRole('header', { name: 'Medical passport' })).toBeTruthy();
    expect(auth.prompts).toHaveLength(2);
  });

  it('does not ask when the lock is turned off', async () => {
    const { auth } = await passport({ lockOff: true });
    expect(await screen.findByRole('header', { name: 'Medical passport' })).toBeTruthy();
    expect((auth as FakeAuth).prompts).toEqual([]);
  });

  it('opens with a note when the phone has no screen lock (never locks her out)', async () => {
    const auth = fakeAuth({ enrolled: false });
    await passport({ auth });
    expect(await screen.findByRole('header', { name: 'Medical passport' })).toBeTruthy();
    expect(screen.getByText(/no screen lock set up/)).toBeTruthy();
    expect(auth.prompts).toEqual([]);
  });

  it('locks again when the app goes to the background', async () => {
    let handler: (s: string) => void = () => {};
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _t: string,
      cb: (s: string) => void,
    ) => {
      handler = cb;
      return { remove: () => {} };
    }) as never);
    const auth = fakeAuth();
    await passport({ auth });
    await screen.findByRole('header', { name: 'Medical passport' });
    auth.succeed = false;
    await act(async () => handler('background'));
    expect(await screen.findByRole('header', { name: 'Your passport is locked' })).toBeTruthy();
    spy.mockRestore();
  });

  it('does not re-lock in the background when the lock is off', async () => {
    let handler: (s: string) => void = () => {};
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _t: string,
      cb: (s: string) => void,
    ) => {
      handler = cb;
      return { remove: () => {} };
    }) as never);
    await passport({ lockOff: true });
    await screen.findByRole('header', { name: 'Medical passport' });
    await act(async () => handler('background'));
    expect(screen.getByRole('header', { name: 'Medical passport' })).toBeTruthy();
    spy.mockRestore();
  });

  it('turning the lock off needs a successful unlock first, and is remembered', async () => {
    const { repos, auth } = await passport();
    await screen.findByRole('header', { name: 'Medical passport' });
    const sw = () => screen.getByRole('switch', { name: /Lock the passport/ });
    (auth as FakeAuth).succeed = false;
    await fireEvent(sw(), 'valueChange', false);
    expect(await screen.findByText(/Not unlocked/)).toBeTruthy();
    expect(await getLockEnabled(repos)).toBe(true);
    (auth as FakeAuth).succeed = true;
    await fireEvent(sw(), 'valueChange', false);
    await waitFor(async () => expect(await getLockEnabled(repos)).toBe(false));
    expect((auth as FakeAuth).prompts.at(-1)).toBe('Turn off the passport lock');
    // Turning it back on needs no prompt.
    const before = (auth as FakeAuth).prompts.length;
    await fireEvent(sw(), 'valueChange', true);
    await waitFor(async () => expect(await getLockEnabled(repos)).toBe(true));
    expect((auth as FakeAuth).prompts).toHaveLength(before);
  });

  it('says so when the device cannot lock at all', async () => {
    await passport({ auth: null });
    expect(await screen.findByText(/Locking is not available on this device/)).toBeTruthy();
  });
});

describe('PassportScreen', () => {
  it('shows "In 30 seconds" with identity, allergies, medication, emergency contact and right now', async () => {
    await passport({ lockOff: true });
    expect(await screen.findByLabelText('Name: Sample Person')).toBeTruthy();
    expect(screen.getByLabelText('Date of birth: 2 April 1990')).toBeTruthy();
    expect(screen.getByLabelText('Allergies: Sample allergen')).toBeTruthy();
    expect(screen.getByLabelText('Medication: Sample medicine')).toBeTruthy();
    expect(screen.getByLabelText('Emergency contact: Sam (friend), 07700 900123')).toBeTruthy();
    expect(screen.getByLabelText('Right now: Right shoulder, 7 of 10 (Severe)')).toBeTruthy();
  });

  it('puts a Call button for the emergency contact on the hero card', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    await passport({ lockOff: true });
    await fireEvent.press(await screen.findByRole('button', { name: 'Call Sam' }));
    expect(open).toHaveBeenCalledWith('tel:07700900123');
    open.mockRestore();
  });

  it('shows allergies as labelled badges, not colour alone', async () => {
    await passport({ lockOff: true });
    expect(await screen.findByLabelText('Allergies: Sample allergen')).toBeTruthy();
    expect(screen.getByText('Sample allergen')).toBeTruthy();
  });

  it('is gentle when nothing has been added', async () => {
    await passport({ lockOff: true, seeded: false });
    expect(await screen.findByLabelText('Name: Not added yet')).toBeTruthy();
    expect(screen.getByLabelText('Allergies: None added yet')).toBeTruthy();
    expect(screen.queryByLabelText(/^Right now/)).toBeNull();
  });

  it('edits identity details', async () => {
    const { repos } = await passport({ lockOff: true, seeded: false });
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit your details' }));
    await fireEvent.changeText(await screen.findByLabelText('Full name'), 'New Name');
    await fireEvent.changeText(
      screen.getByLabelText('Date of birth (year-month-day)'),
      '1985-01-31',
    );
    await fireEvent.changeText(screen.getByLabelText('Country code (for emergency numbers)'), 'gb');
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByLabelText('Name: New Name')).toBeTruthy();
    expect(await repos.profile.get()).toEqual({
      fullName: 'New Name',
      dateOfBirth: '1985-01-31',
      countryCode: 'GB',
    });
  });

  it('shows a kind message for a bad date instead of losing the form', async () => {
    await passport({ lockOff: true, seeded: false });
    await fireEvent.press(await screen.findByRole('button', { name: 'Edit your details' }));
    await fireEvent.changeText(
      await screen.findByLabelText('Date of birth (year-month-day)'),
      'tomorrow',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByLabelText('Full name')).toBeTruthy();
  });

  it('opens the share and clinician flows', async () => {
    const { onShare, onClinician } = await passport({ lockOff: true });
    await fireEvent.press(await screen.findByRole('button', { name: 'Share one-page summary' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Show clinician' }));
    expect(onShare).toHaveBeenCalled();
    expect(onClinician).toHaveBeenCalled();
  });

  describe('Full history sections', () => {
    const full = async (o: Opts = {}) => {
      const r = await passport({ lockOff: true, ...o });
      await fireEvent.press(await screen.findByRole('radio', { name: 'Full history' }));
      await screen.findByRole('header', { name: 'Conditions' });
      return r;
    };

    it('lists conditions with Physical and Mental tags, and every other section', async () => {
      await full();
      for (const h of [
        'Conditions',
        'Medication',
        'Allergies',
        'Care team',
        'Emergency contact',
        'Questions to ask',
      ]) {
        expect(screen.getByRole('header', { name: h })).toBeTruthy();
      }
      expect(await screen.findByText('Sample condition A')).toBeTruthy();
      expect(screen.getByLabelText('Physical')).toBeTruthy();
      expect(screen.getByLabelText('Mental')).toBeTruthy();
      expect(
        screen.getByText(/Lumen only records your medication. It cannot advise on it/),
      ).toBeTruthy();
    });

    it('adds a condition', async () => {
      const { repos } = await full({ seeded: false });
      await fireEvent.press(await screen.findByRole('button', { name: 'Add condition' }));
      await fireEvent.changeText(screen.getByLabelText('Condition'), 'New condition');
      await fireEvent.press(screen.getByRole('checkbox', { name: 'Mental' }));
      await fireEvent.changeText(screen.getByLabelText('Since (year)'), '2020');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByText('New condition')).toBeTruthy();
      expect(await repos.conditions.list()).toMatchObject([
        { name: 'New condition', kind: 'mental', sinceYear: 2020, note: null },
      ]);
    });

    it('asks for a name first, kindly', async () => {
      await full({ seeded: false });
      await fireEvent.press(await screen.findByRole('button', { name: 'Add allergy' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(screen.getByRole('alert')).toHaveTextContent('Please give it a name first.');
    });

    it('shows the repository’s plain message for a bad value (year)', async () => {
      await full({ seeded: false });
      await fireEvent.press(await screen.findByRole('button', { name: 'Add condition' }));
      await fireEvent.changeText(screen.getByLabelText('Condition'), 'X');
      await fireEvent.changeText(screen.getByLabelText('Since (year)'), '1');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      expect(await screen.findByRole('alert')).toBeTruthy();
      expect(screen.getByLabelText('Condition').props.value).toBe('X');
    });

    it('edits a medication and can mark it not taken now', async () => {
      const { repos } = await full();
      await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample medicine' }));
      await fireEvent.changeText(screen.getByLabelText('Dose'), '20 mg');
      await fireEvent(screen.getByRole('switch', { name: 'Taking it now' }), 'valueChange', false);
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      await waitFor(async () =>
        expect(await repos.medications.list()).toMatchObject([{ dose: '20 mg', active: false }]),
      );
      expect(await screen.findByText(/not taking now/)).toBeTruthy();
      expect(screen.getByLabelText('Medication: None added yet')).toBeTruthy();
    });

    it('deletes only after confirming, and can keep it instead', async () => {
      const { repos } = await full();
      await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sample allergen' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Delete Sample allergen' }));
      expect(screen.getByText('Delete Sample allergen?')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Keep it' }));
      expect(await repos.allergies.list()).toHaveLength(1);
      await fireEvent.press(screen.getByRole('button', { name: 'Delete Sample allergen' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Yes, delete' }));
      await waitFor(async () => expect(await repos.allergies.list()).toHaveLength(0));
      expect(await screen.findByText('No allergies added yet.')).toBeTruthy();
    });

    it('adds, edits and removes care team and emergency contact (keeps order)', async () => {
      const { repos } = await full();
      await fireEvent.press(await screen.findByRole('button', { name: 'Edit Sam' }));
      await fireEvent.changeText(screen.getByLabelText('Phone'), '07700 900999');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      await waitFor(async () =>
        expect((await repos.emergencyContacts.list())[0]).toMatchObject({
          phone: '07700 900999',
          sortOrder: 0,
        }),
      );
      await fireEvent.press(screen.getByRole('button', { name: 'Add clinician' }));
      await fireEvent.changeText(screen.getByLabelText('Name'), 'GP Example');
      await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
      await waitFor(async () => expect(await repos.clinicians.list()).toHaveLength(2));
    });

    it('keeps and removes her questions for the summary', async () => {
      const { repos } = await full();
      await fireEvent.changeText(screen.getByLabelText('Your question'), '  Could physio help? ');
      await fireEvent.press(screen.getByRole('button', { name: 'Add a question' }));
      expect(await screen.findByText('Could physio help?')).toBeTruthy();
      expect(await getQuestions(repos)).toEqual(['Could physio help?']);
      await fireEvent.press(
        screen.getByRole('button', { name: 'Remove question: Could physio help?' }),
      );
      await waitFor(async () => expect(await getQuestions(repos)).toEqual([]));
      expect(await screen.findByText('No questions yet.')).toBeTruthy();
    });
  });

  describe('accessibility', () => {
    it('has headings, labelled controls and 48dp targets', async () => {
      await passport({ lockOff: true });
      await screen.findByLabelText('Name: Sample Person');
      expect(screen.getAllByRole('header').map((h) => String(h.props.children))).toEqual([
        'Medical passport',
        'In 30 seconds',
      ]);
      expect(screen.getByLabelText('View')).toBeTruthy();
      for (const b of screen.getAllByRole('button')) {
        const st =
          typeof b.props.style === 'function' ? b.props.style({ pressed: false }) : b.props.style;
        const flat = Object.assign({}, ...[st].flat(3).filter(Boolean)) as { minHeight?: number };
        expect(flat.minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
        expect(b.props.accessibilityLabel).toBeTruthy();
      }
    });

    it('uses no guilt or medical-advice wording', async () => {
      await passport({ lockOff: true });
      await screen.findByLabelText('Name: Sample Person');
      expect(JSON.stringify(screen.toJSON())).not.toMatch(
        /missed|failed|overdue|streak|you should take/i,
      );
    });
  });
});

describe('SummaryScreen', () => {
  const open = (o: Opts = {}) => {
    const onClose = jest.fn();
    return mount(<SummaryScreen onClose={onClose} />, { lockOff: true, ...o }).then((r) => ({
      ...r,
      onClose,
    }));
  };

  it('previews exactly what will be in the PDF before anything is shared', async () => {
    const { pdf } = await open();
    expect(await screen.findByText('Sample Person')).toBeTruthy();
    expect(screen.getByText('2 April 1990')).toBeTruthy();
    expect(screen.getByText('Sample condition A (Physical)')).toBeTruthy();
    expect(screen.getByText('Sample condition B (Mental)')).toBeTruthy();
    expect(screen.getByText('Sample medicine, 10 mg, Morning')).toBeTruthy();
    expect(screen.getByText(/Nothing leaves your phone until you choose/)).toBeTruthy();
    expect((pdf as FakePdf).rendered).toEqual([]);
    expect((pdf as FakePdf).shared).toEqual([]);
  });

  it('creates the PDF and opens the share sheet only after she taps the button', async () => {
    const { pdf } = await open();
    await fireEvent.press(await screen.findByRole('button', { name: 'Create and share PDF' }));
    expect(await screen.findByText(/Your PDF is ready/)).toBeTruthy();
    const p = pdf as FakePdf;
    expect(p.rendered).toHaveLength(1);
    expect(p.rendered[0]).toContain('Health summary: Sample Person');
    expect(p.rendered[0]).toContain('Sample allergen');
    expect(p.shared).toEqual([{ uri: 'file:///summary-1.pdf', title: 'Health summary' }]);
  });

  it('shows a kind message and shares nothing if the PDF cannot be made', async () => {
    const pdf = fakePdf();
    pdf.failRender = true;
    await open({ pdf });
    await fireEvent.press(await screen.findByRole('button', { name: 'Create and share PDF' }));
    expect(
      await screen.findByText(/could not make the PDF just now. Nothing was shared/),
    ).toBeTruthy();
    expect(pdf.shared).toEqual([]);
  });

  it('says so when PDF is not available on the device', async () => {
    await open({ pdf: null });
    expect(await screen.findByText(/PDF sharing is not available on this device/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Create and share PDF' })).toBeNull();
  });

  it('works for an empty passport, and closes', async () => {
    const { onClose } = await open({ seeded: false });
    expect(await screen.findByText(/Not enough entries yet to point out a pattern/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('is behind the lock: nothing renders until unlocked', async () => {
    const auth = fakeAuth({ succeed: false });
    await mount(
      <PassportGate>
        <SummaryScreen onClose={() => {}} />
      </PassportGate>,
      { auth },
    );
    expect(await screen.findByRole('header', { name: 'Your passport is locked' })).toBeTruthy();
    expect(screen.queryByText('Sample Person')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Create and share PDF' })).toBeNull();
  });
});

describe('ClinicianScreen', () => {
  it('shows the key facts in large type, in one readable list', async () => {
    const onClose = jest.fn();
    await mount(<ClinicianScreen onClose={onClose} />, { lockOff: true });
    expect(await screen.findByLabelText('Name: Sample Person')).toBeTruthy();
    expect(screen.getByLabelText('Allergies: Sample allergen (Rash)')).toBeTruthy();
    expect(
      screen.getByLabelText(
        'Conditions: Sample condition A (Physical). Sample condition B (Mental)',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Medication: Sample medicine, 10 mg, Morning')).toBeTruthy();
    expect(screen.getByLabelText('Emergency contact: Sam (friend): 07700 900123')).toBeTruthy();
    const big = screen.getByText('Sample Person');
    const style = Object.assign({}, ...[big.props.style].flat(3).filter(Boolean)) as {
      fontSize: number;
    };
    expect(style.fontSize).toBeGreaterThanOrEqual(30);
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('is kind when empty', async () => {
    await mount(<ClinicianScreen onClose={() => {}} />, { lockOff: true, seeded: false });
    expect(await screen.findByLabelText('Allergies: None added yet')).toBeTruthy();
  });
});

describe('passport data helpers', () => {
  it('questions: trims, caps, ignores junk, and survives damaged storage', async () => {
    const { repos } = await createTestRepos();
    await saveQuestions(repos, ['  a  ', '', 'b'.repeat(300)]);
    const qs = await getQuestions(repos);
    expect(qs[0]).toBe('a');
    expect(qs[1]).toHaveLength(200);
    await repos.settings.set('passport.questions', '{bad');
    expect(await getQuestions(repos)).toEqual([]);
    await repos.settings.set('passport.questions', '"str"');
    expect(await getQuestions(repos)).toEqual([]);
  });

  it('loadSummaryData reads the last 30 days only', async () => {
    const { repos } = await createTestRepos();
    await repos.painEntries.create({
      occurredAt: new Date(2026, 10, 1, 9).getTime(),
      strength: 5,
      regions: [{ region: 'neck', strength: null }],
    });
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 5, 9).getTime(),
      strength: 6,
      regions: [{ region: 'neck', strength: null }],
    });
    const d = await loadSummaryData(repos, '2026-12-06');
    expect(d.pain).toHaveLength(1);
  });
});
