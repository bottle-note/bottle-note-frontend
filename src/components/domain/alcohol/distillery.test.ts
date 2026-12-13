import { isKnownDistillery, toDistilleryLabel } from './distillery';

describe('distillery', () => {
  it('ETC와 -는 증류소로 보지 않는다', () => {
    expect(isKnownDistillery('ETC')).toBe(false);
    expect(isKnownDistillery('-')).toBe(false);
    expect(isKnownDistillery('')).toBe(false);
    expect(isKnownDistillery('글렌피딕')).toBe(true);
  });

  it('이름에 증류소가 없을 때만 증류소를 붙인다', () => {
    expect(toDistilleryLabel('글렌피딕')).toBe('글렌피딕 증류소');
    expect(toDistilleryLabel('스자키 증류소')).toBe('스자키 증류소');
    expect(toDistilleryLabel('버지니아 디스틸러리')).toBe(
      '버지니아 디스틸러리',
    );
  });
});
