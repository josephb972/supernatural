import { render, screen } from '@testing-library/react-native';

import Gallery from '../app/dev/gallery';

it('shows every base component in the gallery', async () => {
  await render(<Gallery />);
  for (const heading of [
    'Button',
    'Chip',
    'SegmentedControl',
    'Card',
    'ScalePills',
    'PainStrength',
    'Tag',
    'TabBar',
  ]) {
    expect(screen.getByRole('header', { name: heading })).toBeTruthy();
  }
});
