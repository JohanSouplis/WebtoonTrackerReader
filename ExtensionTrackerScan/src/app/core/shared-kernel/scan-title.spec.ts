import { EmptyScanTitle, ScanTitle } from './scan-title';

describe('ScanTitle', () => {
  it.each(['', '  '])('should refuse "%s" when it names no series', (text) => {
    expect(() => ScanTitle.of(text)).toThrow(EmptyScanTitle);
    expect(ScanTitle.parse(text)).toBeUndefined();
  });

  it('should keep the text of a title when it names a series', () => {
    expect(ScanTitle.of('Solo Leveling').value).toBe('Solo Leveling');
  });
});
