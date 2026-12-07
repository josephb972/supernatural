import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { CalendarExplainerScreen } from '@/features/plan/CalendarExplainerScreen';
import { PlanScreen } from '@/features/plan';
import { CalendarProvider } from '@/lib/calendar/context';
import type { CalendarPort } from '@/lib/calendar/port';
import { fakeCalendar } from '@/lib/calendar/testing';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW = new Date(2026, 11, 6, 9, 0).getTime();
const DAY = '2026-12-06';

async function explainer(port: CalendarPort | null) {
  const { repos } = await createTestRepos();
  const onDone = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <CalendarProvider port={port}>
        <CalendarExplainerScreen onDone={onDone} />
      </CalendarProvider>
    </RepositoriesProvider>,
  );
  return { repos, onDone };
}

describe('CalendarExplainerScreen', () => {
  it('explains before it asks, and does not ask the system until she taps Allow', async () => {
    const cal = fakeCalendar('undetermined');
    await explainer(cal);
    expect(screen.getByRole('header', { name: 'Bring in your calendar?' })).toBeTruthy();
    expect(screen.getByText(/Never notes, places or guests/)).toBeTruthy();
    expect(screen.getByText(/Your own events are never edited or deleted/)).toBeTruthy();
    expect(screen.getByText(/works fine without it/)).toBeTruthy();
    expect(cal.calls).toEqual([]);
  });

  it('allowing asks the system once and remembers the choice', async () => {
    const cal = fakeCalendar('undetermined');
    const { repos, onDone } = await explainer(cal);
    await fireEvent.press(screen.getByRole('button', { name: 'Allow calendar access' }));
    expect(await screen.findByText(/Connected/)).toBeTruthy();
    expect(cal.calls).toEqual(['request']);
    expect(await repos.settings.get('calendar.choice')).toBe('allowed');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalled();
  });

  it('if the system says no, the app carries on and says so kindly', async () => {
    const cal = fakeCalendar('undetermined');
    cal.setAccess('undetermined', 'denied');
    const { repos } = await explainer(cal);
    await fireEvent.press(screen.getByRole('button', { name: 'Allow calendar access' }));
    expect(await screen.findByText(/That is okay\. Lumen works without it/)).toBeTruthy();
    expect(await repos.settings.get('calendar.choice')).toBe('declined');
  });

  it('"Not now" never shows the system prompt', async () => {
    const cal = fakeCalendar('undetermined');
    const { repos, onDone } = await explainer(cal);
    await fireEvent.press(screen.getByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(cal.calls).toEqual([]);
    expect(await repos.settings.get('calendar.choice')).toBe('declined');
  });

  it('shows a kind message if the request fails', async () => {
    const cal = fakeCalendar('undetermined');
    cal.requestAccess = async () => {
      throw new Error('x');
    };
    await explainer(cal);
    await fireEvent.press(screen.getByRole('button', { name: 'Allow calendar access' }));
    expect(await screen.findByText(/could not reach your calendar/)).toBeTruthy();
  });

  it('says so when the device has no calendar', async () => {
    await explainer(null);
    expect(screen.getByText(/no calendar Lumen can use/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Allow calendar access' })).toBeNull();
  });

  it('is accessible: headings, labelled buttons, 48dp targets, no guilt wording', async () => {
    await explainer(fakeCalendar('undetermined'));
    expect(screen.getAllByRole('header').length).toBe(4);
    for (const b of screen.getAllByRole('button')) {
      const st =
        typeof b.props.style === 'function' ? b.props.style({ pressed: false }) : b.props.style;
      const flat = Object.assign({}, ...[st].flat(3).filter(Boolean)) as { minHeight?: number };
      expect(flat.minHeight ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
      expect(b.props.accessibilityLabel).toBeTruthy();
    }
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/missed|failed|overdue|streak/i);
  });
});

describe('Plan screen without a calendar (manual items)', () => {
  async function plan(port: CalendarPort | null) {
    const { repos } = await createTestRepos();
    await repos.checkIns.save({
      day: DAY,
      energy: 3,
      body: 3,
      mind: 3,
      sleepHours: null,
      notes: null,
    });
    const onOpenCalendar = jest.fn();
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <CalendarProvider port={port}>
          <PlanScreen onOpenCheckIn={() => {}} onOpenCalendar={onOpenCalendar} />
        </CalendarProvider>
      </RepositoriesProvider>,
    );
    await screen.findByText('Rebuilt for a steady day.');
    return { repos, onOpenCalendar };
  }

  it('lets her add an item by hand and shows it in the plan', async () => {
    const { repos } = await plan(null);
    expect(screen.queryByRole('button', { name: 'Connect your calendar' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Add something to today' }));
    await fireEvent.changeText(screen.getByLabelText('What is it?'), '  Short walk ');
    await fireEvent.press(screen.getByRole('radio', { name: 'Heavy' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add to today' }));
    expect(await screen.findByLabelText(/Short walk, .*3 pts$/)).toBeTruthy();
    expect(await repos.planItems.listByDay(DAY)).toMatchObject([
      { title: 'Short walk', costPoints: 3, essential: false },
    ]);
  });

  it('asks for a name first, kindly, and can be cancelled', async () => {
    await plan(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Add something to today' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Add to today' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Give it a short name/);
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('button', { name: 'Add something to today' })).toBeTruthy();
  });

  it('an essential manual item is kept and tagged Essential', async () => {
    await plan(null);
    await fireEvent.press(screen.getByRole('button', { name: 'Add something to today' }));
    await fireEvent.changeText(screen.getByLabelText('What is it?'), 'Evening tablets');
    await fireEvent(
      screen.getByRole('switch', { name: 'It needs to happen today' }),
      'valueChange',
      true,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Add to today' }));
    expect(await screen.findByLabelText(/Evening tablets, Essential/)).toBeTruthy();
  });

  it('offers to connect a calendar when one exists, and opens the explainer', async () => {
    const { onOpenCalendar } = await plan(fakeCalendar('undetermined'));
    await fireEvent.press(screen.getByRole('button', { name: 'Connect your calendar' }));
    expect(onOpenCalendar).toHaveBeenCalled();
  });

  it('shows a gentle note when access was switched off, and still plans', async () => {
    const cal = fakeCalendar('denied');
    const { repos } = await createTestRepos();
    await repos.checkIns.save({
      day: DAY,
      energy: 3,
      body: 3,
      mind: 3,
      sleepHours: null,
      notes: null,
    });
    await repos.settings.set('calendar.choice', 'allowed');
    await render(
      <RepositoriesProvider repos={repos} now={() => NOW}>
        <CalendarProvider port={cal}>
          <PlanScreen onOpenCheckIn={() => {}} />
        </CalendarProvider>
      </RepositoriesProvider>,
    );
    expect(await screen.findByText(/Calendar access is off in your phone’s settings/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Connect your calendar' })).toBeNull();
  });
});
