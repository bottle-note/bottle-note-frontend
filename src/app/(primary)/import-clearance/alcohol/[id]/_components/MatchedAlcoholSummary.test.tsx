import { fireEvent, render, screen, within } from '@testing-library/react';
import type { AlcoholInfo } from '@/api/alcohol/types';
import { trackGA4Event } from '@/utils/analytics/ga4';
import { MatchedAlcoholSummary } from './MatchedAlcoholSummary';

jest.mock('@/utils/analytics/ga4', () => ({ trackGA4Event: jest.fn() }));

const alcohol: AlcoholInfo = {
  alcoholId: 31,
  alcoholUrlImg: '/bottle.svg',
  korName: '아드벡 10년',
  engName: 'Ardbeg 10yo',
  korCategory: '싱글 몰트',
  engCategory: 'Single Malt',
  korRegion: '스코틀랜드/아일라',
  engRegion: 'Scotland/Islay',
  abv: '46%',
  description: '피트 향이 나는 위스키',
  alcoholsTastingTags: ['피트', '스모키'],
  cask: '',
  korDistillery: '아드벡',
  engDistillery: 'Ardbeg',
  rating: 4,
  myAvgRating: 0,
  myRating: 0,
  totalRatingsCount: 1,
  isPicked: false,
};

it('수입 신고 매칭 카드의 태그와 설명을 같은 상세 링크에 넣고 선택을 한 번 집계한다', () => {
  render(<MatchedAlcoholSummary alcohol={alcohol} declarationId={123} />);
  const link = screen.getByRole('link');
  expect(link).toHaveAttribute('href', '/alcohols/31');
  for (const part of ['싱글 몰트', '아일라', '46%']) {
    expect(within(link).getByText(part)).toBeVisible();
  }
  expect(within(link).getByText(alcohol.description)).toBeVisible();
  link.addEventListener('click', (event) => event.preventDefault(), {
    once: true,
  });
  fireEvent.click(within(link).getByText('피트'));
  expect(trackGA4Event).toHaveBeenCalledTimes(1);
  expect(trackGA4Event).toHaveBeenCalledWith(
    'select_import_clearance_alcohol',
    {
      declaration_id: '123',
      alcohol_id: '31',
      entry_source: 'summary',
    },
  );
});
