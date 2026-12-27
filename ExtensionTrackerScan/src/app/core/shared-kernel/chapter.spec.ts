import { Chapter, InvalidChapter } from './chapter';

describe('Chapter', () => {
  it.each([0, 0.5, 489.1])(
    'should accept %d when it is zero or a positive number',
    (value) => {
      expect(Chapter.of(value).value).toBe(value);
    },
  );

  it.each([-1, NaN, Infinity])(
    'should refuse %d when no chapter can bear it',
    (value) => {
      expect(() => Chapter.of(value)).toThrow(InvalidChapter);
    },
  );
});
