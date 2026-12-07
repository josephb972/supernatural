/**
 * Pain diary screens: the list, the by-place view, the entry detail with edit and delete, and
 * the log form's edit mode. Includes an accessibility audit of each state.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { PainEntryScreen, PainHistoryScreen, PainLogScreen } from '@/features/pain';
import { RepositoriesProvider } from '@/lib/repositories';
import { auditScreen, headings } from '@/ui/auditTree';

const NOW = new Date(2026, 11, 6, 15, 0).getTime();
const at = (day: number, h: number) => new Date(2026, 11, day, h).getTime();
const earlier = new Date(2026, 10, 20, 14).getTime();

async function world() {
  const { repos } = await createTestRepos();
  const a = await repos.painEntries.create({
    occurredAt: at(6, 9),
    strength: 8,
    regions: [
      { region: 'shoulder_right', strength: null },
      { region: 'hand_right', strength: 4 },
    ],
    types: ['burning'],
    triggers: ['stress'],
    durationKind: 'few_hours',
    ongoing: true,
    mindState: 2,
    note: 'after typing',
  });
  await repos.painEntries.create({
    occurredAt: at(5, 14),
    strength: 5,
    regions: [{ region: 'hip_left', strength: null }],
    types: ['aching'],
  });
  await repos.painEntries.create({
    occurredAt: earlier,
    strength: 2,
    regions: [{ region: 'neck', strength: null }],
  });
  return { repos, firstId: a.id };
}

const wrap = (repos: Awaited<ReturnType<typeof world>>['repos'], ui: ReactNode) =>
  render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      {ui}
    </RepositoriesProvider>,
  );

describe('PainHistoryScreen', () => {
  it('lists entries by day with place, strength and time, and passes the audit', async () => {
    const { repos } = await world();
    const onOpenEntry = jest.fn();
    await wrap(repos, <PainHistoryScreen onOpenEntry={onOpenEntry} onLog={() => {}} />);
    await screen.findByText('3 entries on 3 days');
    expect(screen.getByText('Sunday 6 December, 1 entry', { exact: false })).toBeTruthy();
    const row = screen.getByLabelText('09:00, Right hand, Right shoulder, 8 of 10, Severe. Open');
    await fireEvent.press(row);
    expect(onOpenEntry).toHaveBeenCalledWith(expect.any(String));
    expect(auditScreen()).toEqual([]);
    expect(headings().length).toBeGreaterThan(0);
  });

  it('the week strip says nothing logged rather than no pain', async () => {
    const { repos } = await world();
    await wrap(repos, <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} />);
    await screen.findByLabelText('Sun: worst 8 of 10, 1 entry');
    expect(screen.getByLabelText('Mon: nothing logged')).toBeTruthy();
  });

  it('filters by place and clears the filter', async () => {
    const { repos } = await world();
    await wrap(repos, <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} />);
    await screen.findByText('3 entries on 3 days');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Left hip' }));
    expect(screen.getByText('1 entry on 1 day')).toBeTruthy();
    await fireEvent.press(screen.getByText('Show everything'));
    expect(screen.getByText('3 entries on 3 days')).toBeTruthy();
  });

  it('shows a kind message when a filter matches nothing', async () => {
    const { repos } = await world();
    await wrap(repos, <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} />);
    await screen.findByText('3 entries on 3 days');
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Left hip' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Severe (7–10)' }));
    expect(screen.getByText('Nothing matches these filters.')).toBeTruthy();
  });

  it('the time range limits the list', async () => {
    const { repos } = await world();
    await wrap(repos, <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} />);
    await screen.findByText('3 entries on 3 days');
    await fireEvent.press(screen.getByRole('radio', { name: '7 days' }));
    await screen.findByText('2 entries on 2 days');
    expect(screen.queryByLabelText(/Neck/)).toBeNull();
  });

  it('shows an empty state with no entries', async () => {
    const { repos } = await createTestRepos();
    await wrap(repos, <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} />);
    await screen.findByText(/No entries yet/);
    expect(auditScreen()).toEqual([]);
  });

  it('the by-place view summarises each place without saying why', async () => {
    const { repos } = await world();
    await wrap(
      repos,
      <PainHistoryScreen onOpenEntry={() => {}} onLog={() => {}} initialView="areas" />,
    );
    await screen.findByText(/Logged 1 time on 1 day\. Average 8, strongest 8 of 10\./);
    expect(screen.getByText(/Average 4, strongest 4 of 10/)).toBeTruthy();
    expect(screen.getAllByText('Nothing logged here in the time before.').length).toBeGreaterThan(
      0,
    );
    expect(auditScreen()).toEqual([]);
    // "See entries" jumps to the diary with that place filtered.
    await fireEvent.press(screen.getByLabelText('See Left hip entries'));
    await screen.findByText('1 entry on 1 day');
  });
});

describe('PainEntryScreen', () => {
  it('shows everything recorded, including a place’s own strength', async () => {
    const { repos, firstId } = await world();
    await wrap(repos, <PainEntryScreen id={firstId} onClose={() => {}} onEdit={() => {}} />);
    await screen.findByText('8 of 10, Severe');
    expect(screen.getByText('Right shoulder')).toBeTruthy();
    expect(screen.getByText('Right hand: 4 of 10')).toBeTruthy();
    expect(screen.getByText('Burning')).toBeTruthy();
    expect(screen.getByText('Stress')).toBeTruthy();
    expect(screen.getByText('A few hours')).toBeTruthy();
    expect(screen.getByText('Still happening now')).toBeTruthy();
    expect(screen.getByText('Low')).toBeTruthy();
    expect(screen.getByText('after typing')).toBeTruthy();
    expect(auditScreen()).toEqual([]);
  });

  it('asks before deleting, and keeping it deletes nothing', async () => {
    const { repos, firstId } = await world();
    const onClose = jest.fn();
    await wrap(repos, <PainEntryScreen id={firstId} onClose={onClose} onEdit={() => {}} />);
    await screen.findByText('8 of 10, Severe');
    await fireEvent.press(screen.getByText('Delete'));
    expect(screen.getByText('Delete this entry? This cannot be undone.')).toBeTruthy();
    expect(auditScreen()).toEqual([]);
    await fireEvent.press(screen.getByText('Keep it'));
    expect(await repos.painEntries.get(firstId)).not.toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('deletes after confirming', async () => {
    const { repos, firstId } = await world();
    const onClose = jest.fn();
    await wrap(repos, <PainEntryScreen id={firstId} onClose={onClose} onEdit={() => {}} />);
    await screen.findByText('8 of 10, Severe');
    await fireEvent.press(screen.getByText('Delete'));
    await fireEvent.press(screen.getByText('Yes, delete it'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await repos.painEntries.get(firstId)).toBeNull();
  });

  it('edit opens the form for this entry', async () => {
    const { repos, firstId } = await world();
    const onEdit = jest.fn();
    await wrap(repos, <PainEntryScreen id={firstId} onClose={() => {}} onEdit={onEdit} />);
    await screen.findByText('8 of 10, Severe');
    await fireEvent.press(screen.getByText('Edit'));
    expect(onEdit).toHaveBeenCalledWith(firstId);
  });

  it('is kind about an entry that is gone', async () => {
    const { repos } = await world();
    await wrap(repos, <PainEntryScreen id="nope" onClose={() => {}} onEdit={() => {}} />);
    await screen.findByText('That entry is no longer here.');
  });

  it('shows crisis help when the note mentions self-harm, never hiding the entry', async () => {
    const { repos } = await createTestRepos();
    const e = await repos.painEntries.create({
      occurredAt: at(6, 9),
      strength: 9,
      regions: [{ region: 'head', strength: null }],
      note: 'I want to end my life',
    });
    await wrap(repos, <PainEntryScreen id={e.id} onClose={() => {}} onEdit={() => {}} />);
    await screen.findByText('I want to end my life');
    expect(screen.getByTestId('crisis-notice')).toBeTruthy();
  });
});

describe('PainLogScreen edit mode', () => {
  it('loads the entry, saves changes as an update and keeps the same entry', async () => {
    const { repos, firstId } = await world();
    const onClose = jest.fn();
    await wrap(repos, <PainLogScreen editId={firstId} onClose={onClose} />);
    await screen.findByText('Edit entry');
    expect(screen.queryByText('Same as last time')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Lower strength for Right hand' }));
    await fireEvent.press(screen.getByText('Save changes'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const saved = await repos.painEntries.get(firstId);
    expect(saved!.regions.find((r) => r.region === 'hand_right')!.strength).toBe(3);
    expect(saved!.note).toBe('after typing');
    expect(saved!.occurredAt).toBe(at(6, 9));
    expect((await repos.painEntries.listBetween('2026-11-01', '2026-12-06')).length).toBe(3);
  });

  it('a new entry can give one place its own strength', async () => {
    const { repos } = await createTestRepos();
    const onClose = jest.fn();
    await wrap(repos, <PainLogScreen onClose={onClose} />);
    await fireEvent.press(screen.getByText('Choose from a list instead'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Left hip' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Neck' }));
    await fireEvent.press(screen.getByRole('button', { name: /Set to severe/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Lower strength for Neck' }));
    await fireEvent.press(screen.getByText('Save entry'));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const [saved] = await repos.painEntries.listBetween('2026-12-06', '2026-12-06');
    expect(saved!.strength).toBe(8);
    expect(saved!.regions.find((r) => r.region === 'neck')!.strength).toBe(7);
    expect(saved!.regions.find((r) => r.region === 'hip_left')!.strength).toBeNull();
  });

  it('after saving a new entry, offers to see it in the diary', async () => {
    const { repos } = await createTestRepos();
    const onOpenEntry = jest.fn();
    const onClose = jest.fn();
    await wrap(repos, <PainLogScreen onClose={onClose} onOpenEntry={onOpenEntry} />);
    await fireEvent.press(screen.getByText('Choose from a list instead'));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Neck' }));
    await fireEvent.press(screen.getByRole('button', { name: /Set to mild/ }));
    await fireEvent.press(screen.getByText('Save entry'));
    await fireEvent.press(await screen.findByText('See it in your diary'));
    expect(onOpenEntry).toHaveBeenCalledWith(expect.any(String));
    expect(onClose).toHaveBeenCalled();
  });
});
