import { fireEvent, render, screen } from '@testing-library/react-native';

import Gallery from '../app/dev/gallery';
import { auditScreen, headings } from '@/ui/auditTree';

const SECTIONS = [
  'Type scale',
  'Button',
  'ActionChip',
  'Chip',
  'SegmentedControl',
  'Card',
  'ScalePills',
  'PainStrength',
  'Tag',
  'TopAppBar',
  'ListItem',
  'SectionHeader',
  'StatTile',
  'ProgressRing',
  'Snackbar',
  'EmptyState',
  'Skeleton',
  'BottomSheet',
  'Fab',
  'NavigationBar',
  'Icons',
];

it('shows every component in the gallery', async () => {
  await render(<Gallery />);
  for (const heading of SECTIONS) {
    expect(screen.getByRole('header', { name: heading })).toBeTruthy();
  }
});

describe.each(['Light', 'Evening'])('accessibility audit in the %s theme', (theme) => {
  it('has named, 48dp interactive elements and headings', async () => {
    await render(<Gallery />);
    await fireEvent.press(screen.getByRole('radio', { name: theme }));
    expect(screen.getByRole('radio', { name: theme, checked: true })).toBeTruthy();
    expect(auditScreen()).toEqual([]);
    expect(headings().length).toBeGreaterThan(5);
  });

  it('opens the bottom sheet with a sticky Save and closes it', async () => {
    await render(<Gallery />);
    await fireEvent.press(screen.getByRole('radio', { name: theme }));
    await fireEvent.press(screen.getByRole('button', { name: 'Open the sheet' }));
    expect(screen.getByRole('button', { name: 'Save' })).toBeTruthy();
    expect(auditScreen()).toEqual([]);
    await fireEvent.press(screen.getByRole('button', { name: 'Close Log pain' }));
  });
});
