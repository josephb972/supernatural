import { fireEvent, render, screen } from '@testing-library/react-native';

import { PainStrength, painLabel } from './PainStrength';

describe('painLabel', () => {
  it.each([
    [0, 'Mild'],
    [3, 'Mild'],
    [4, 'Moderate'],
    [6, 'Moderate'],
    [7, 'Severe'],
    [10, 'Severe'],
  ])('%i is %s', (n, label) => {
    expect(painLabel(n)).toBe(label);
  });
});

describe('PainStrength', () => {
  it('shows the number and a text label', async () => {
    await render(<PainStrength value={5} onChange={() => {}} />);
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('Moderate')).toBeTruthy();
  });

  it('is an adjustable control with a spoken value', async () => {
    await render(<PainStrength value={8} onChange={() => {}} />);
    const el = screen.getByRole('adjustable', { name: 'Pain strength' });
    expect(el.props.accessibilityValue).toEqual({ text: '8 of 10, Severe' });
  });

  it('increments and decrements with the buttons', async () => {
    const onChange = jest.fn();
    await render(<PainStrength value={5} onChange={onChange} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Increase pain strength' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Decrease pain strength' }));
    expect(onChange).toHaveBeenNthCalledWith(1, 6);
    expect(onChange).toHaveBeenNthCalledWith(2, 4);
  });

  it('disables decrease at 0 and increase at 10', async () => {
    const { rerender } = await render(<PainStrength value={0} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Decrease pain strength' })).toBeDisabled();
    await rerender(<PainStrength value={10} onChange={() => {}} />);
    expect(screen.getByRole('button', { name: 'Increase pain strength' })).toBeDisabled();
  });

  it('supports screen reader increment/decrement actions and clamps', async () => {
    const onChange = jest.fn();
    await render(<PainStrength value={10} onChange={onChange} />);
    const el = screen.getByRole('adjustable', { name: 'Pain strength' });
    await fireEvent(el, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    await fireEvent(el, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(onChange).toHaveBeenNthCalledWith(1, 10);
    expect(onChange).toHaveBeenNthCalledWith(2, 9);
  });
});
