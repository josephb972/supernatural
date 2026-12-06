import { fireEvent, render, screen } from '@testing-library/react-native';

import { ScalePills } from './ScalePills';

const labels = ['Empty', 'Low', 'Okay', 'Good', 'Full'] as const;

describe('ScalePills', () => {
  it('renders five options in a labelled radio group', async () => {
    await render(
      <ScalePills labels={labels} value={null} onChange={() => {}} accessibilityLabel="Energy" />,
    );
    expect(screen.getByLabelText('Energy').props.accessibilityRole).toBe('radiogroup');
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('gives each option a descriptive label including its number and word', async () => {
    await render(
      <ScalePills labels={labels} value={null} onChange={() => {}} accessibilityLabel="Energy" />,
    );
    expect(screen.getByRole('radio', { name: 'Energy 1 of 5, Empty' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Energy 5 of 5, Full' })).toBeTruthy();
  });

  it('marks only the selected value as checked', async () => {
    await render(
      <ScalePills labels={labels} value={3} onChange={() => {}} accessibilityLabel="Energy" />,
    );
    expect(screen.getByRole('radio', { name: 'Energy 3 of 5, Okay', checked: true })).toBeTruthy();
    expect(screen.getAllByRole('radio', { checked: true })).toHaveLength(1);
  });

  it('calls onChange with the pressed number', async () => {
    const onChange = jest.fn();
    await render(
      <ScalePills labels={labels} value={null} onChange={onChange} accessibilityLabel="Mind" />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'Mind 4 of 5, Good' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });
});
