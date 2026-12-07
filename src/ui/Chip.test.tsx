import { fireEvent, render, screen } from '@testing-library/react-native';

import { Chip } from './Chip';

describe('Chip', () => {
  it('exposes a checkbox role with its checked state', async () => {
    await render(<Chip label="Burning" selected onToggle={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Burning', checked: true })).toBeTruthy();
  });

  it('reports not checked when unselected', async () => {
    await render(<Chip label="Burning" selected={false} onToggle={() => {}} />);
    expect(screen.getByRole('checkbox', { name: 'Burning', checked: false })).toBeTruthy();
  });

  it('toggles to the opposite value on press', async () => {
    const onToggle = jest.fn();
    await render(<Chip label="Burning" selected={false} onToggle={onToggle} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Burning' }));
    expect(onToggle).toHaveBeenCalledWith(true);
  });

  it('meets the 48dp minimum touch target', async () => {
    await render(<Chip label="Burning" selected={false} onToggle={() => {}} />);
    const style = screen.getByRole('checkbox', { name: 'Burning' }).props.style;
    expect(
      [style].flat(Infinity).some((s: { minHeight?: number }) => (s?.minHeight ?? 0) >= 48),
    ).toBe(true);
  });
});
