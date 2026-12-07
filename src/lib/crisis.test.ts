import { helpLinesFor, mentionsSelfHarm, spaceNumber } from './crisis';

describe('mentionsSelfHarm', () => {
  it.each([
    'I feel suicidal tonight',
    'thinking about suicide',
    'I want to kill myself',
    'I just want to end my life',
    'wish I was dead',
    'I want to die',
    "I don't want to be here anymore",
    'I do not want to be alive',
    'thinking about self-harm',
    'self harm urges',
    'I might hurt myself',
    'everyone is better off without me',
    'no reason to live',
    'I want to END IT ALL',
  ])('detects: %s', (text) => {
    expect(mentionsSelfHarm(text)).toBe(true);
  });

  it.each([
    'Shoulder pain after typing',
    'Anxious about tomorrow',
    'my back is killing me',
    'Felt like I could cry',
    'this pain is killing me',
  ])('does not flag ordinary notes: %s', (text) => {
    expect(mentionsSelfHarm(text)).toBe(false);
  });

  it('errs on the side of showing help for ambiguous phrases', () => {
    expect(mentionsSelfHarm('I want to die laughing')).toBe(true);
  });

  it('handles empty input', () => {
    expect(mentionsSelfHarm('')).toBe(false);
    expect(mentionsSelfHarm(null)).toBe(false);
    expect(mentionsSelfHarm(undefined)).toBe(false);
  });
});

describe('helpLinesFor', () => {
  it.each([
    ['GB', '999', 'Samaritans'],
    ['gb', '999', 'Samaritans'],
    ['US', '911', '988 Suicide & Crisis Lifeline'],
    ['CA', '911', '988 Suicide Crisis Helpline'],
    ['AU', '000', 'Lifeline'],
    ['NZ', '111', 'Need to talk? 1737'],
    ['IE', '999', 'Samaritans'],
  ])('%s -> %s', (code, number, line) => {
    const h = helpLinesFor(code);
    expect(h.emergencyNumber).toBe(number);
    expect(h.crisisLine?.name).toBe(line);
  });

  it.each([[null], [undefined], ['ZZ'], ['']])('falls back to 112 for %p', (code) => {
    expect(helpLinesFor(code)).toMatchObject({ emergencyNumber: '112', crisisLine: null });
  });

  it('spaces six-digit numbers for reading aloud', () => {
    expect(spaceNumber('116123')).toBe('116 123');
    expect(spaceNumber('988')).toBe('988');
  });
});
