import { render, screen } from '@testing-library/react-native';

import { PlaceholderScreen } from './placeholder-screen';

describe('PlaceholderScreen', () => {
  it('renders an accessible heading and hint', async () => {
    await render(<PlaceholderScreen title="Today" hint="Coming soon" />);
    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy();
    expect(screen.getByText('Coming soon')).toBeTruthy();
  });
});
