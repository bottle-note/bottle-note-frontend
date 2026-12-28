import { render, screen } from '@testing-library/react';
import { PicksListItem } from './PicksListItem';
import { RatingsListItem } from './RatingsListItem';
import { ReviewList } from './ReviewList';

jest.mock('@/components/feature/List/_components/ItemImage', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

jest.mock('@/components/domain/alcohol/AlcoholPickButton', () => ({
  __esModule: true,
  default: () => <button>찜 취소</button>,
}));

jest.mock('@/store/modalStore', () => ({
  __esModule: true,
  default: () => ({ handleLoginModal: jest.fn() }),
}));

const baseMyBottleInfo = {
  alcoholId: 1,
  alcoholKorName: '테스트 위스키',
  alcoholEngName: 'Test Whisky',
  korCategoryName: '싱글 몰트',
  imageUrl: 'https://example.com/whisky.jpg',
  isHot: true,
};

describe('MyBottle list items', () => {
  it('별점 항목의 본문, 보조 정보, 구분선에 시맨틱 색상 토큰을 사용한다', () => {
    render(
      <RatingsListItem
        data={{
          baseMyBottleInfo,
          myRatingPoint: 4,
          averageRatingPoint: 3.5,
          averageRatingCount: 12,
          ratingModifyAt: '2026-07-31',
        }}
        isMyPage
      />,
    );

    expect(screen.getByText('내 별점').closest('article')).toHaveClass(
      'border-stroke-neutral-subtle',
      'text-fg-neutral',
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/alcohols/1');
    expect(screen.getByRole('link')).toContainElement(screen.getByText('4.0'));
    expect(screen.getByRole('link')).toHaveTextContent(
      /내 별점.*4.0.*평균.*3.5.*\(12\)/,
    );
    expect(screen.queryByText('HOT 5')).toBeNull();
    expect(screen.getByText('3.5').parentElement).toHaveClass(
      'text-fg-neutral-muted',
    );
    expect(screen.getByText('4.0')).toHaveClass('text-fg-brand');
  });

  it('다른 사람의 별점을 내 별점으로 표시하지 않는다', () => {
    render(
      <RatingsListItem
        isMyPage={false}
        data={{
          baseMyBottleInfo,
          myRatingPoint: 3,
          averageRatingPoint: 4.1,
          averageRatingCount: 12,
          ratingModifyAt: '2026-07-31',
        }}
      />,
    );
    expect(screen.queryByText('내 별점')).toBeNull();
    expect(screen.getByRole('link')).toHaveTextContent(/3.0.*평균.*4.1/);
  });

  const review = {
    baseMyBottleInfo: {
      ...baseMyBottleInfo,
      alcoholKorName: '아드벡 앤쏠로지 더 유니콘스 테일 14년',
    },
    reviewId: 1,
    isMyReview: true,
    reviewModifyAt: '2026-07-31T11:22:00',
    reviewContent: '다크 모드에서도 읽을 수 있는 리뷰',
    reviewTastingTags: ['피트', '레몬', '피트'],
    isBestReview: true,
  };

  it('수정일과 베스트 배지, 리뷰, 태그를 사진과 별점 없이 리뷰 상세 링크로 묶는다', () => {
    render(<ReviewList reviews={[review]} />);
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/review/1');
    expect(link.querySelector('img')).toBeNull();
    expect(link.querySelector('time')).toHaveAttribute(
      'datetime',
      review.reviewModifyAt,
    );
    expect(link).toHaveTextContent(/31일 금요일.*베스트.*14년/);
    expect(link).not.toHaveTextContent('싱글 몰트');
    expect(screen.getByText('피트')).toHaveClass('label-default');
    expect(screen.getByText('레몬')).toHaveClass('label-default');
    expect(link.querySelector('button')).toBeNull();
    expect(screen.getByText('14년')).toHaveClass('shrink-0');
    expect(screen.getByText(review.reviewContent)).toHaveClass(
      'line-clamp-2',
      'text-15',
    );
    expect(screen.queryByText(/별점|HOT 5|TEST WHISKY/)).toBeNull();
  });

  it('월 제목을 화면 상단에 고정하지 않는다', () => {
    render(<ReviewList reviews={[review]} />);
    const month = screen.getByRole('heading', { level: 2 });
    expect(month).not.toHaveClass('sticky');
    expect(month).not.toHaveClass('fixed');
  });

  it('추가 로딩 시 같은 달 제목은 한 번만 표시하고 날짜는 반복하며 연도를 구분한다', () => {
    const { rerender } = render(<ReviewList reviews={[review]} />);
    rerender(
      <ReviewList
        reviews={[
          review,
          {
            ...review,
            reviewId: 2,
            isBestReview: false,
            reviewTastingTags: [],
          },
          { ...review, reviewId: 3, reviewModifyAt: '2025-07-12' },
        ]}
      />,
    );
    const headings = screen.getAllByRole('heading', { level: 2 });
    expect(headings).toHaveLength(2);
    expect(headings[0]).toHaveTextContent(/7월.*2026/);
    expect(headings[1]).toHaveTextContent(/7월.*2025/);
    expect(screen.getAllByText('금요일')).toHaveLength(2);
    const second = screen.getAllByRole('link')[1];
    expect(second).toHaveAttribute('href', '/review/2');
    expect(second.querySelector('.label-default')).toBeNull();
    expect(second).not.toHaveTextContent('싱글 몰트');
  });

  it('찜 항목의 통계와 관계 표시를 보조 텍스트 색상으로 표시한다', () => {
    render(
      <PicksListItem
        data={{
          baseMyBottleInfo,
          isPicked: true,
          totalPicksCount: 8,
        }}
        isMyPage={false}
      />,
    );

    expect(screen.getByText('통했찜').closest('article')).toHaveClass(
      'border-stroke-neutral-subtle',
      'text-fg-neutral',
    );
    expect(screen.getByRole('link')).toHaveAttribute('href', '/alcohols/1');
    expect(screen.getByRole('button')).not.toContainElement(
      screen.getByRole('link'),
    );
    expect(screen.getByRole('button').closest('a')).toBeNull();
    expect(screen.getByText('통했찜')).toHaveClass('text-fg-neutral-muted');
    expect(screen.getByText('찜 8')).toHaveClass('text-fg-neutral-muted');
    expect(screen.queryByText('HOT 5')).toBeNull();
    expect(screen.queryByText(/평균|아직 평가 없음/)).toBeNull();
    expect(screen.queryByText('TEST WHISKY')).toBeNull();
  });
});
