import { fireEvent, render, screen } from '@testing-library/react-native';

import { ActionChip } from './ActionChip';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { Card } from './Card';
import { EmptyState } from './EmptyState';
import { Fab } from './Fab';
import { ICON_NAMES } from './icons';
import { ListItem } from './ListItem';
import { NavigationBar } from './NavigationBar';
import { ProgressRing } from './ProgressRing';
import { Screen } from './Screen';
import { SectionHeader } from './SectionHeader';
import { SkeletonList } from './Skeleton';
import { Snackbar } from './Snackbar';
import { StatTile } from './StatTile';
import { Text } from './Text';
import { ThemeProvider } from './theme';
import { TopAppBar } from './TopAppBar';
import { MIN_TOUCH, typeScale } from './tokens';

describe.each(['light', 'evening'] as const)('new components (%s)', (mode) => {
  const wrap = (ui: React.ReactElement) => <ThemeProvider mode={mode}>{ui}</ThemeProvider>;

  it('TopAppBar: heading, back and actions are named buttons', async () => {
    const onBack = jest.fn();
    const onAction = jest.fn();
    await render(
      wrap(
        <TopAppBar
          title="Plan"
          eyebrow="Sunday"
          onBack={onBack}
          actions={[{ label: 'Settings', icon: 'settings', onPress: onAction }]}
        />,
      ),
    );
    expect(screen.getByRole('header', { name: 'Plan' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Settings' }));
    expect(onBack).toHaveBeenCalledTimes(1);
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('NavigationBar: labels always visible, selected tab announced', async () => {
    const onPress = jest.fn();
    await render(
      wrap(
        <NavigationBar
          items={[
            { key: 'a', label: 'Today', icon: 'sun', active: true, onPress: () => {} },
            { key: 'b', label: 'Plan', icon: 'calendar', active: false, onPress },
          ]}
        />,
      ),
    );
    expect(screen.getByRole('tab', { name: 'Today', selected: true })).toBeTruthy();
    expect(screen.getByText('Plan')).toBeTruthy();
    await fireEvent.press(screen.getByRole('tab', { name: 'Plan' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('Fab: a labelled, large button', async () => {
    const onPress = jest.fn();
    await render(wrap(<Fab label="Log pain" onPress={onPress} />));
    await fireEvent.press(screen.getByRole('button', { name: 'Log pain' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ListItem: pressable row combines title and supporting text', async () => {
    const onPress = jest.fn();
    await render(
      wrap(
        <ListItem icon="medication" title="Medication" supporting="3 active" onPress={onPress} />,
      ),
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Medication, 3 active' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('ListItem: without onPress it is plain text, not a button', async () => {
    await render(wrap(<ListItem title="Static row" />));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Static row')).toBeTruthy();
  });

  it('ActionChip is a named button that fires onPress', async () => {
    const onPress = jest.fn();
    await render(wrap(<ActionChip label="Pain" icon="effortPhysical" onPress={onPress} />));
    await fireEvent.press(screen.getByRole('button', { name: 'Pain' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('Screen shows header, content, sticky footer and a floating button', async () => {
    const onFab = jest.fn();
    await render(
      wrap(
        <Screen
          header={<TopAppBar title="Plan" />}
          footer={<Button title="Next" onPress={() => {}} />}
          fab={{ label: 'Log pain', onPress: onFab }}
        >
          <Text>Content</Text>
        </Screen>,
      ),
    );
    expect(screen.getByRole('header', { name: 'Plan' })).toBeTruthy();
    expect(screen.getByText('Content')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Log pain' }));
    expect(onFab).toHaveBeenCalledTimes(1);
  });

  it('SectionHeader is a heading', async () => {
    await render(wrap(<SectionHeader title="Next up" trailing="3 steps" />));
    expect(screen.getByRole('header', { name: 'Next up' })).toBeTruthy();
    expect(screen.getByText('3 steps')).toBeTruthy();
  });

  it('BottomSheet: shows content and footer, closes from the scrim and the close button', async () => {
    const onClose = jest.fn();
    await render(
      wrap(
        <BottomSheet
          visible
          onClose={onClose}
          title="Log pain"
          footer={<Button title="Save" onPress={() => {}} />}
        >
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    expect(screen.getByRole('header', { name: 'Log pain' })).toBeTruthy();
    expect(screen.getByText('Body')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Close Log pain' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('BottomSheet renders nothing when hidden', async () => {
    await render(
      wrap(
        <BottomSheet visible={false} onClose={() => {}} title="Hidden">
          <Text>Body</Text>
        </BottomSheet>,
      ),
    );
    expect(screen.queryByText('Body')).toBeNull();
  });

  it('Snackbar: polite live region with an Undo action', async () => {
    const onAction = jest.fn();
    await render(
      wrap(<Snackbar message="Moved to tomorrow." actionLabel="Undo" onAction={onAction} />),
    );
    expect(screen.getByText('Moved to tomorrow.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('EmptyState: heading, kind sentence and one action', async () => {
    const onAction = jest.fn();
    await render(
      wrap(
        <EmptyState
          title="Nothing yet"
          body="No rush."
          actionLabel="Check in"
          onAction={onAction}
        />,
      ),
    );
    expect(screen.getByRole('header', { name: 'Nothing yet' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Check in' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('SkeletonList is announced once as Loading', async () => {
    await render(wrap(<SkeletonList rows={2} />));
    expect(screen.getByLabelText('Loading')).toBeTruthy();
  });

  it('StatTile reads as one sentence', async () => {
    await render(wrap(<StatTile label="Pain today" value="6 of 10" supporting="Moderate" />));
    expect(screen.getByLabelText('Pain today: 6 of 10. Moderate')).toBeTruthy();
  });

  it('ProgressRing: progressbar with spoken value and visible caption, clamped', async () => {
    await render(
      wrap(
        <ProgressRing
          progress={4}
          value="9"
          caption="over by 1"
          accessibilityLabel="9 of 8 points"
          over
        />,
      ),
    );
    const bar = screen.getByRole('progressbar', { name: '9 of 8 points' });
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });
    expect(screen.getByText('over by 1')).toBeTruthy();
  });

  it('Card variants render their children', async () => {
    await render(
      wrap(
        <>
          <Card>
            <Text>tonal</Text>
          </Card>
          <Card tone="plain">
            <Text>plain</Text>
          </Card>
          <Card tone="hero" container="mind">
            <Text>hero</Text>
          </Card>
          <Card tone="accent">
            <Text>accent</Text>
          </Card>
        </>,
      ),
    );
    for (const t of ['tonal', 'plain', 'hero', 'accent']) expect(screen.getByText(t)).toBeTruthy();
  });

  it('Button: tonal variant with icon is still one named button', async () => {
    await render(wrap(<Button title="Share" variant="tonal" icon="share" onPress={() => {}} />));
    expect(screen.getByRole('button', { name: 'Share' })).toBeTruthy();
  });

  it('Text variants follow the type scale', async () => {
    await render(wrap(<Text variant="headline">Big</Text>));
    const style = [screen.getByText('Big').props.style].flat(4).filter(Boolean);
    expect(Object.assign({}, ...style)).toMatchObject({ fontSize: typeScale.headline.size });
  });
});

describe('design system rules', () => {
  it('type scale matches the spec', () => {
    expect(Object.fromEntries(Object.entries(typeScale).map(([k, v]) => [k, v.size]))).toEqual({
      display: 40,
      headline: 28,
      title: 22,
      body: 16,
      label: 14,
      caption: 13,
    });
  });

  it('the touch minimum is 48dp', () => {
    expect(MIN_TOUCH).toBe(48);
  });

  it('every icon name maps to a glyph (set is not empty and unique)', () => {
    expect(ICON_NAMES.length).toBeGreaterThan(40);
    expect(new Set(ICON_NAMES).size).toBe(ICON_NAMES.length);
  });
});
