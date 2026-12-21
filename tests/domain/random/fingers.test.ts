import { pickWinnerFinger } from '../../../src/domain/random/fingers';

describe('pickWinnerFinger', () => {
  test('returns null when no finger is active', () => {
    expect(pickWinnerFinger([], () => 0.5)).toBeNull();
  });

  test('returns the finger at the drawn index', () => {
    const fingers = ['Ana', 'Beto', 'Cami', 'Dani'];
    expect(pickWinnerFinger(fingers, () => 0)).toBe('Ana');
    expect(pickWinnerFinger(fingers, () => 0.25)).toBe('Beto');
    expect(pickWinnerFinger(fingers, () => 0.75)).toBe('Dani');
  });

  test('never returns an index outside the active fingers', () => {
    const fingers = [1, 2, 3];
    expect(pickWinnerFinger(fingers, () => 1)).toBe(3);
    expect(pickWinnerFinger(fingers, () => -1)).toBe(1);
  });
});
