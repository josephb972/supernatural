import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Linking, StyleSheet as RNStyleSheet } from 'react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { PainLogScreen } from '@/features/pain';
import { RepositoriesProvider } from '@/lib/repositories';
import { MIN_TOUCH } from '@/ui';

const NOW = new Date(2026, 11, 6, 19, 38).getTime();

async function setup(
  seed?: (r: Awaited<ReturnType<typeof createTestRepos>>['repos']) => Promise<void>,
) {
  const { repos } = await createTestRepos();
  await seed?.(repos);
  const onClose = jest.fn();
  await render(
    <RepositoriesProvider repos={repos} now={() => NOW}>
      <PainLogScreen onClose={onClose} />
    </RepositoriesProvider>,
  );
  await screen.findByRole('header', { name: 'Log pain' });
  return { repos, onClose };
}

const mapSpot = (r: string) => screen.getByTestId(`map-${r}`, { hidden: true });

describe('PainLogScreen', () => {
  it('saves a minimal entry with only region + strength', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(mapSpot('shoulder_right'));
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    const [e] = await repos.painEntries.listByDay('2026-12-06');
    expect(e).toMatchObject({
      occurredAt: NOW,
      strength: 1,
      regions: [{ region: 'shoulder_right', strength: null }],
      types: [],
      triggers: [],
      durationKind: null,
      ongoing: false,
      mindState: null,
      note: null,
    });
  });

  it('quick strength choices set Mild, Moderate or Severe in one tap (region, quick choice, save)', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(mapSpot('knee_left'));
    await fireEvent.press(screen.getByRole('button', { name: 'Set to severe, 8 of 10' }));
    expect(
      screen.getByRole('adjustable', { name: 'Pain strength' }).props.accessibilityValue.text,
    ).toBe('8 of 10, Severe');
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect((await repos.painEntries.latest())!.strength).toBe(7);
  });

  it('does not save and says kindly what is missing', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Choose where it hurts and how strong it is, then save.',
    );
    await fireEvent.press(mapSpot('neck'));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Set how strong it is, then save.');
    expect(onClose).not.toHaveBeenCalled();
    expect(await repos.painEntries.latest()).toBeNull();
  });

  it('shows the strength on the marker and toggles regions off again', async () => {
    await setup();
    await fireEvent.press(mapSpot('neck'));
    expect(within(mapSpot('neck')).getByText('•', { hidden: true })).toBeTruthy();
    for (let i = 0; i < 7; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    }
    expect(within(mapSpot('neck')).getByText('7', { hidden: true })).toBeTruthy();
    await fireEvent.press(mapSpot('neck'));
    expect(within(mapSpot('neck')).queryByText('7', { hidden: true })).toBeNull();
  });

  it('switches between front and back', async () => {
    await setup();
    expect(screen.queryByTestId('map-lower_back', { hidden: true })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Back' }));
    expect(mapSpot('lower_back')).toBeTruthy();
    expect(screen.queryByTestId('map-chest', { hidden: true })).toBeNull();
  });

  it('shows the front drawing, then the back drawing, behind the markers', async () => {
    await setup();
    const frontSource = screen.getByTestId('body-image-front', { hidden: true }).props.source;
    expect(screen.queryByTestId('body-image-back', { hidden: true })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Back' }));
    const back = screen.getByTestId('body-image-back', { hidden: true });
    expect(back.props.source).not.toEqual(frontSource);
    // The picture is decoration: the markers and the list carry the meaning.
    expect(back.props.accessibilityIgnoresInvertColors).toBe(true);
  });

  it('has finer regions on the map: forearm on the front, calf and back of thigh on the back', async () => {
    await setup();
    expect(mapSpot('forearm_left')).toBeTruthy();
    expect(mapSpot('elbow_right')).toBeTruthy();
    expect(screen.queryByTestId('map-arm_left', { hidden: true })).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Back' }));
    expect(mapSpot('calf_left')).toBeTruthy();
    expect(mapSpot('hamstring_right')).toBeTruthy();
    expect(mapSpot('buttock_left')).toBeTruthy();
  });

  it('zooms in for wrists and ribs, and back out', async () => {
    await setup();
    expect(screen.queryByTestId('map-wrist_left', { hidden: true })).toBeNull();
    expect(screen.queryByTestId('map-ribs_right', { hidden: true })).toBeNull();
    expect(screen.getByText('Zoom 1×', { hidden: true })).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Zoom in', { hidden: true }));
    expect(screen.getByText('Zoom 2×', { hidden: true })).toBeTruthy();
    expect(mapSpot('wrist_left')).toBeTruthy();
    expect(mapSpot('ribs_right')).toBeTruthy();
    // The usual targets are still there, and the map is bigger.
    expect(mapSpot('forearm_left')).toBeTruthy();
    const canvas = screen.getByTestId('body-map-canvas', { hidden: true });
    expect(RNStyleSheet.flatten(canvas.props.style).width).toBe(600);

    await fireEvent.press(screen.getByLabelText('Zoom out', { hidden: true }));
    expect(screen.queryByTestId('map-wrist_left', { hidden: true })).toBeNull();
  });

  it('keeps a region chosen while zoomed in after zooming out, and in the view change', async () => {
    await setup();
    await fireEvent.press(screen.getByLabelText('Zoom in', { hidden: true }));
    await fireEvent.press(mapSpot('wrist_right'));
    await fireEvent.press(screen.getByLabelText('Zoom out', { hidden: true }));
    expect(screen.getByText('Right wrist')).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Back' }));
    expect(screen.getByText('Right wrist')).toBeTruthy();
  });

  it('offers a list of regions as a non-visual alternative to the map', async () => {
    const { repos, onClose } = await setup();
    // The map is hidden from screen readers, the list is not.
    expect(screen.queryByTestId('map-neck')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Choose from a list instead' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Left calf' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Lower back' }));
    expect(screen.getByText('Left calf, Lower back')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    const e = await repos.painEntries.latest();
    expect(e!.regions.map((r) => r.region).sort()).toEqual(['calf_left', 'lower_back']);
  });

  it('saves every optional field when given', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(mapSpot('hand_left'));
    for (let i = 0; i < 4; i++) {
      await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    }
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Burning' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Aching' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'A few hours' }));
    await fireEvent(
      screen.getByRole('switch', { name: 'Still happening now' }),
      'valueChange',
      true,
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Stress' }));
    await fireEvent.press(screen.getByLabelText(/^Mind 2 of 5/));
    await fireEvent.changeText(screen.getByLabelText('Note'), '  Started after typing. ');
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await repos.painEntries.latest()).toMatchObject({
      strength: 4,
      regions: [{ region: 'hand_left', strength: null }],
      types: ['aching', 'burning'],
      durationKind: 'few_hours',
      ongoing: true,
      triggers: ['stress'],
      mindState: 2,
      note: 'Started after typing.',
    });
  });

  it('duration chips are exclusive and can be cleared', async () => {
    await setup();
    await fireEvent.press(screen.getByRole('checkbox', { name: 'All day' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Just now' }));
    expect(screen.getByRole('checkbox', { name: 'All day' }).props.accessibilityState.checked).toBe(
      false,
    );
    expect(
      screen.getByRole('checkbox', { name: 'Just now' }).props.accessibilityState.checked,
    ).toBe(true);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Just now' }));
    expect(
      screen.getByRole('checkbox', { name: 'Just now' }).props.accessibilityState.checked,
    ).toBe(false);
  });

  it('lets her change when it happened', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Change time' }));
    await fireEvent.press(screen.getByRole('checkbox', { name: '1 hour ago' }));
    await fireEvent.press(mapSpot('head'));
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect((await repos.painEntries.latest())!.occurredAt).toBe(NOW - 60 * 60_000);
  });

  describe('Same as last time', () => {
    const seed = async (r: Awaited<ReturnType<typeof createTestRepos>>['repos']) => {
      await r.painEntries.create({
        occurredAt: NOW - 86_400_000,
        strength: 7,
        regions: [{ region: 'shoulder_right', strength: null }],
        types: ['burning'],
        triggers: ['stress'],
        durationKind: 'few_hours',
        ongoing: false,
        mindState: 3,
        note: 'yesterday only',
      });
    };

    it('is hidden when there is no earlier entry', async () => {
      await setup();
      expect(screen.queryByRole('button', { name: /Same as last time/ })).toBeNull();
    });

    it('prefills, can be edited, and saves with one more tap', async () => {
      const { repos, onClose } = await setup(seed);
      const btn = await screen.findByRole('button', { name: /Same as last time/ });
      expect(btn.props.accessibilityLabel).toBe(
        'Same as last time: Right shoulder, 7 of 10 (Severe)',
      );
      await fireEvent.press(btn);
      expect(screen.getByText('Right shoulder')).toBeTruthy();
      expect(
        screen.getByRole('checkbox', { name: 'Burning' }).props.accessibilityState.checked,
      ).toBe(true);
      expect(screen.getByLabelText('Note').props.value).toBe('');
      await fireEvent.press(screen.getByRole('button', { name: 'Decrease pain strength' }));
      await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
      await waitFor(() => expect(onClose).toHaveBeenCalled());
      const all = await repos.painEntries.listBetween('2026-12-05', '2026-12-06');
      expect(all).toHaveLength(2);
      expect(all[1]).toMatchObject({
        occurredAt: NOW,
        strength: 6,
        types: ['burning'],
        triggers: ['stress'],
        note: null,
      });
    });
  });

  it('keeps the form and shows a kind message if saving fails', async () => {
    const { repos, onClose } = await setup();
    jest.spyOn(repos.painEntries, 'create').mockRejectedValueOnce(new Error('disk'));
    await fireEvent.press(mapSpot('neck'));
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/did not save/);
    expect(onClose).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });

  it('closes without saving', async () => {
    const { repos, onClose } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
    expect(await repos.painEntries.latest()).toBeNull();
  });

  describe('crisis wording in the note', () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue();
    afterEach(() => open.mockClear());

    it('shows help while typing, never blocks saving, and keeps help visible after', async () => {
      const { repos, onClose } = await setup(async (r) => {
        await r.profile.save({ fullName: 'Sample', dateOfBirth: null, countryCode: 'GB' });
        await r.emergencyContacts.add({
          name: 'Sam',
          relationship: 'friend',
          phone: '07700 900123',
          sortOrder: 0,
        });
      });
      expect(screen.queryByTestId('crisis-notice')).toBeNull();
      await fireEvent.press(mapSpot('head'));
      await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
      await fireEvent.changeText(screen.getByLabelText('Note'), 'I want to end my life');
      expect(await screen.findByTestId('crisis-notice')).toBeTruthy();
      await fireEvent.press(screen.getByRole('button', { name: 'Save entry' }));

      // Saved, and the sheet stays open on a calm screen with help.
      await waitFor(async () => expect(await repos.painEntries.latest()).not.toBeNull());
      expect(onClose).not.toHaveBeenCalled();
      expect(await screen.findByRole('button', { name: 'Call 999' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Call Sam' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Call Samaritans (116 123)' })).toBeTruthy();

      await fireEvent.press(screen.getByRole('button', { name: 'Call Sam' }));
      expect(open).toHaveBeenCalledWith('tel:07700900123');
      await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
      expect(onClose).toHaveBeenCalled();
    });

    it('falls back to 112 and a helpline directory when the country is unknown', async () => {
      await setup();
      await fireEvent.changeText(screen.getByLabelText('Note'), 'thinking about suicide');
      expect(await screen.findByRole('button', { name: 'Call 112' })).toBeTruthy();
      expect(screen.getByText(/findahelpline\.com/)).toBeTruthy();
    });

    it('stays quiet for ordinary notes', async () => {
      await setup();
      await fireEvent.changeText(screen.getByLabelText('Note'), 'my back is killing me');
      expect(screen.queryByTestId('crisis-notice')).toBeNull();
    });
  });

  it('uses no guilt wording', async () => {
    await setup();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(
      /missed|failed|overdue|streak|should have/i,
    );
  });

  describe('accessibility', () => {
    it('has headed sections in the order the brief asks for', async () => {
      await setup();
      const headings = screen.getAllByRole('header').map((h) => h.props.children ?? '');
      expect(headings.flat()).toEqual([
        'Log pain',
        'When',
        'Where does it hurt?',
        'What does it feel like?',
        'How strong is it?',
        'How long has it lasted?',
        'What might be behind it?',
        'How is your mind right now?',
        'Anything else?',
      ]);
    });

    it('keeps the save button after the note and last in tab order before Close', async () => {
      await setup();
      const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
      expect(labels.slice(-3)).toEqual(['Speak', 'Save entry', 'Close']);
    });

    it('labels every control and hides the map from screen readers', async () => {
      await setup();
      expect(screen.getByLabelText('Note')).toBeTruthy();
      expect(screen.getByRole('switch', { name: 'Still happening now' })).toBeTruthy();
      expect(screen.getByRole('adjustable', { name: 'Pain strength' })).toBeTruthy();
      expect(screen.getByLabelText('Body view')).toBeTruthy();
      expect(screen.getByLabelText('Mind', { exact: true })).toBeTruthy();
      const map = screen.getByTestId('body-map', { hidden: true });
      expect(map.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(map.props.accessibilityElementsHidden).toBe(true);
      // Every map marker has a label for switch/keyboard access too.
      for (const r of ['head', 'knee_left']) {
        expect(mapSpot(r).props.accessibilityLabel).toBeTruthy();
      }
    });

    it('map markers and buttons meet the 48dp touch minimum', async () => {
      await setup();
      const dims = (el: { props: { style?: unknown } }) =>
        Object.assign(
          {},
          ...[
            typeof el.props.style === 'function'
              ? el.props.style({ pressed: false })
              : el.props.style,
          ]
            .flat(3)
            .filter(Boolean),
        ) as {
          minHeight?: number;
          height?: number;
        };
      for (const b of screen.getAllByRole('button')) {
        expect(dims(b).minHeight ?? dims(b).height ?? 0).toBeGreaterThanOrEqual(MIN_TOUCH);
      }
      expect(dims(mapSpot('neck')).height).toBeGreaterThanOrEqual(MIN_TOUCH);
    });
  });
});
