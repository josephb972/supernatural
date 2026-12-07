import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from './Button';
import { SegmentedControl } from './SegmentedControl';
import { Tag } from './Tag';

describe('Button', () => {
  it('is a labelled button and fires onPress', async () => {
    const onPress = jest.fn();
    await render(<Button title="Build my day" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Build my day' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button title="Save" disabled onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('allows a longer accessibility label than the visible title', async () => {
    await render(<Button title="Save" accessibilityLabel="Save pain entry" onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Save pain entry' })).toBeTruthy();
  });
});

describe('SegmentedControl', () => {
  const options = [
    { value: 'rest', label: 'Rest' },
    { value: 'full', label: 'Full' },
  ] as const;

  it('marks the current option and reports changes', async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        options={options}
        value="rest"
        onChange={onChange}
        accessibilityLabel="Day mode"
      />,
    );
    expect(screen.getByRole('radio', { name: 'Rest', checked: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: 'Full' }));
    expect(onChange).toHaveBeenCalledWith('full');
  });
});

describe('Tag', () => {
  it('always shows its meaning as text', async () => {
    await render(<Tag kind="moved" />);
    expect(screen.getByText('Moved')).toBeTruthy();
  });
});
