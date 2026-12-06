import { render, screen } from '@testing-library/react-native';

import PassportScreen from '../app/(tabs)/passport';
import PatternsScreen from '../app/(tabs)/patterns';
import PlanScreen from '../app/(tabs)/plan';

describe.each([
  ['Plan', PlanScreen],
  ['Patterns', PatternsScreen],
  ['Medical passport', PassportScreen],
])('%s placeholder route', (title, Screen) => {
  it('renders an accessible heading', async () => {
    await render(<Screen />);
    expect(screen.getByRole('header', { name: title })).toBeTruthy();
  });
});
