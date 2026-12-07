import { fireEvent, render, screen } from '@testing-library/react-native';

import { createTestRepos } from '@/db/testing/nodeSqlite';
import { SunScale } from '@/ui';

describe('SunScale', () => {
  it('turns a tap across the sun into a level from 1 to 5', async () => {
    const onChange = jest.fn();
    await render(<SunScale value={3} onChange={onChange} />);
    // Hidden from screen readers on purpose: the numbered buttons carry the controls.
    const stage = screen.getByTestId('sun-scale', { includeHiddenElements: true });
    fireEvent(stage, 'layout', { nativeEvent: { layout: { width: 500, height: 150 } } });
    fireEvent.press(stage, { nativeEvent: { locationX: 10 } });
    fireEvent.press(stage, { nativeEvent: { locationX: 490 } });
    expect(onChange).toHaveBeenNthCalledWith(1, 1);
    expect(onChange).toHaveBeenNthCalledWith(2, 5);
  });
});

describe('plan item demand', () => {
  it('defaults by kind and keeps the type she chose', async () => {
    const { repos } = await createTestRepos();
    const day = '2026-12-06';
    const rest = await repos.planItems.create({ title: 'Rest', kind: 'rest', day });
    const task = await repos.planItems.create({ title: 'Admin', kind: 'task', day });
    const meal = await repos.planItems.create({ title: 'Lunch', kind: 'meal', day });
    const talk = await repos.planItems.create({
      title: 'Hard call',
      kind: 'task',
      day,
      demand: 'emotional',
      costPoints: 3,
    });
    expect([rest.demand, task.demand, meal.demand, talk.demand]).toEqual([
      'rest',
      'attention',
      'physical',
      'emotional',
    ]);
    await expect(
      repos.planItems.create({ title: 'x', kind: 'task', day, demand: 'nope' as never }),
    ).rejects.toThrow();
  });
});
