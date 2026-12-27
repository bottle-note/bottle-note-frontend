import { render, screen } from '@testing-library/react';
import type { ExploreAlcohol } from '@/types/Explore';
import { ROUTES } from '@/constants/routes';
import ItemInfo from '@/components/feature/List/_components/ItemInfo';
import WhiskeyListItem from './WhiskeyListItem';

jest.mock('@/components/feature/List/_components/ItemImage', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

jest.mock('@/components/feature/List/_components/ItemInfo', () => ({
  __esModule: true,
  default: jest.fn(({ korName }: { korName: string }) => <p>{korName}</p>),
}));

const mockItemInfo = ItemInfo as jest.Mock;

const createContent = (
  abv: string,
  alcoholsTastingTags: string[] = [],
): ExploreAlcohol => ({
  alcoholId: 1,
  alcoholUrlImg: 'https://example.com/whisky.jpg',
  korName: '글렌피딕 12년',
  engName: 'Glenfiddich 12 Years Old',
  korCategory: '싱글 몰트',
  engCategory: 'Single Malt',
  korRegion: '스코틀랜드',
  engRegion: 'Scotland',
  cask: 'Oak Casks',
  abv,
  korDistillery: '글렌피딕 증류소',
  engDistillery: 'Glenfiddich Distillery',
  rating: 4.2,
  totalRatingsCount: 10,
  myRating: 4,
  myAvgRating: 4,
  isPicked: false,
  alcoholsTastingTags,
});

describe('WhiskeyListItem', () => {
  beforeEach(() => {
    mockItemInfo.mockClear();
  });

  it.each(['40', '40%', '40% %'])(
    '도수 입력값 "%s"을 퍼센트 기호 하나로 표시한다',
    (abv) => {
      render(<WhiskeyListItem content={createContent(abv)} />);

      expect(screen.getByText('싱글 몰트 · 40%')).toHaveClass(
        'text-fg-neutral-muted',
      );
    },
  );

  it.each(['', 'N/A'])('유효하지 않은 도수 "%s"는 생략한다', (abv) => {
    render(<WhiskeyListItem content={createContent(abv)} />);
    expect(screen.getByText('싱글 몰트')).toBeInTheDocument();
  });

  it('전체 평점과 평가 수 뒤에 직접 준 별점을 표시한다', () => {
    render(
      <WhiskeyListItem
        content={{ ...createContent('57.1%'), myAvgRating: 2.5 }}
      />,
    );
    expect(screen.getByRole('link')).toHaveTextContent(
      /평균 별점.*4.2.*평가 수.*\(10\).*내 별점.*4.0/,
    );
    expect(screen.queryByText('2.5')).toBeNull();
  });

  it('내 별점이 없으면 리뷰 평균으로 대체하지 않고, 평가가 없어도 태그는 유지한다', () => {
    render(
      <WhiskeyListItem
        content={{
          ...createContent('40', ['피트']),
          myRating: 0,
          rating: 0,
          totalRatingsCount: 0,
        }}
      />,
    );
    expect(screen.queryByText(/내 별점/)).toBeNull();
    expect(screen.getByText('아직 평가 없음')).toBeInTheDocument();
    expect(screen.getByText('피트')).toBeInTheDocument();
  });

  it('평가가 0건일 때만 평균을 숨기고 내 별점은 별도로 판단한다', () => {
    const content = { ...createContent('40'), myRating: 0 };
    const { rerender } = render(
      <WhiskeyListItem content={{ ...content, totalRatingsCount: 0 }} />,
    );
    expect(screen.getByText('아직 평가 없음')).toBeInTheDocument();
    expect(screen.queryByText('4.2')).toBeNull();
    rerender(<WhiskeyListItem content={content} />);
    expect(screen.getByText('4.2')).toBeInTheDocument();
    expect(screen.queryByText(/내 별점/)).toBeNull();
  });

  it('모든 고유 태그와 위스키 상세 이동 링크를 유지한다', () => {
    const content = createContent('40', [
      '바닐라',
      '오크',
      '바닐라',
      '긴 여운',
      '시트러스',
      '캐러멜',
    ]);

    render(<WhiskeyListItem content={content} />);

    expect(screen.getAllByText('바닐라')).toHaveLength(1);
    ['오크', '긴 여운', '시트러스', '캐러멜'].forEach((tag) => {
      expect(screen.getByText(tag)).toBeInTheDocument();
    });
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    const detailLinks = screen.getAllByRole('link');
    expect(detailLinks).toHaveLength(1);
    expect(detailLinks[0]).toContainElement(screen.getByText('바닐라'));
    expect(detailLinks[0].querySelector('img')).toBeInTheDocument();
    detailLinks.forEach((link) => {
      expect(link).toHaveAttribute(
        'href',
        ROUTES.ALCOHOL.DETAIL(content.alcoholId),
      );
    });
  });

  it('동일한 기존 카드 데이터는 부모가 다시 렌더돼도 다시 렌더하지 않는다', () => {
    const content = createContent('40', ['바닐라', '오크']);
    const { rerender } = render(<WhiskeyListItem content={content} />);
    const initialRenderCount = mockItemInfo.mock.calls.length;

    rerender(<WhiskeyListItem content={content} />);

    expect(mockItemInfo).toHaveBeenCalledTimes(initialRenderCount);
  });
});
