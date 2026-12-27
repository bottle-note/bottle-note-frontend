import { render, screen } from '@testing-library/react';
import { PicksListItem } from './PicksListItem';
import { RatingsListItem } from './RatingsListItem';
import { ReviewListItem } from './ReviewListItem';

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

  it('사진, 리뷰 본문, 리뷰 태그와 수정일을 하나의 리뷰 상세 링크로 묶는다', () => {
    render(
      <ReviewListItem
        data={{
          baseMyBottleInfo,
          reviewId: 1,
          isMyReview: true,
          reviewModifyAt: '2026-07-31',
          reviewContent: '다크 모드에서도 읽을 수 있는 리뷰',
          reviewTastingTags: ['피트', '레몬'],
          isBestReview: true,
        }}
      />,
    );

    const review = screen.getByText('다크 모드에서도 읽을 수 있는 리뷰');

    expect(review.closest('article')).toHaveClass(
      'border-stroke-neutral-subtle',
      'text-fg-neutral',
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/review/1');
    expect(link).toContainElement(review);
    expect(link.querySelector('img')).toBeInTheDocument();
    expect(link).toHaveTextContent(/베스트.*피트.*레몬.*2026.07.31/);
    expect(screen.queryByText('HOT 5')).toBeNull();
    expect(review).toHaveClass('line-clamp-2', 'text-fg-neutral');
    expect(screen.getByText('2026.07.31')).toHaveClass('text-fg-neutral-muted');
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
    expect(screen.getByText('TEST WHISKY').parentElement).toHaveClass(
      'line-clamp-2',
    );
  });
});
