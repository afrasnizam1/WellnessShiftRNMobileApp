import { snapFontSize } from './typeScale';

test('font sizes snap to the app type scale', () => {
  expect([9.5, 11.5, 12, 14, 14.5, 16, 18, 19, 24, 26, 32].map(snapFontSize)).toEqual([10, 11, 13, 15, 15, 17, 17, 20, 22, 28, 34]);
  expect(snapFontSize(13)).toBe(13);
  expect(snapFontSize(48)).toBe(48);
});
