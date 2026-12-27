import { render, screen } from '@testing-library/react';
import type { TastingEventAlcohol } from '@/api/curation-v2/types';
import { ROUTES } from '@/constants/routes';
import { TastingEventLineupItem } from './TastingEventLineupItem';

jest.mock('@/components/feature/List/_components/ItemImage', () => ({
  __esModule: true,
  default: ({ alt }: { alt: string }) => <img alt={alt} />,
}));

jest.mock('@/components/feature/List/_components/ItemInfo', () => ({
  __esModule: true,
  default: ({ korName }: { korName: string }) => <p>{korName}</p>,
}));

const createItem = (alcoholId: number | null): TastingEventAlcohol => ({
  alcohol: {
    alcoholId,
    korName: '글렌모렌지 10년',
    engName: 'Glenmorangie 10 Years Old',
    imageUrl: 'https://example.com/glenmorangie.jpg',
    abv: '40',
    selectedTags: ['시트러스'],
  },
  stats: {
    rating: 4.2,
    totalRatingsCount: 12,
  },
  comment: '부드러운 시트러스 향',
});

describe('TastingEventLineupItem', () => {
  it('상세 이동 가능한 항목 전체를 태그와 설명을 포함한 하나의 링크로 제공한다', () => {
    render(<TastingEventLineupItem item={createItem(123)} order={1} />);

    const link = screen.getByRole('link');

    expect(link).toHaveAttribute('href', ROUTES.ALCOHOL.DETAIL(123));
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByText('상세보기 >')).toBeNull();
    expect(link).toContainElement(screen.getByText('부드러운 시트러스 향'));
    expect(link).toContainElement(screen.getByText('시트러스'));
    expect(link.querySelector('.lucide-chevron-right')).toBeInTheDocument();
    expect(screen.getByText('도수 40%')).toHaveClass('text-fg-neutral-muted');
    expect(link).toHaveTextContent(/4.2.*\(12\)/);
    expect(screen.getByText('부드러운 시트러스 향')).toHaveClass(
      'text-fg-neutral-muted',
    );
  });

  it('시음 순서와 주종을 유지하고 응답에 없는 평가 수는 생략한다', () => {
    const item = createItem(123);
    item.alcohol.korCategory = '싱글 몰트';
    item.alcohol.abv = '40%';
    item.stats = { rating: 4.2 };
    render(<TastingEventLineupItem item={item} order={2} />);
    expect(screen.getByText('싱글 몰트 · 40%')).toBeInTheDocument();
    expect(screen.getByText('4.2')).toBeInTheDocument();
    expect(screen.queryByText(/평가 수/)).toBeNull();
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('상세 ID가 없는 수동 라인업에는 상세 Link와 상세보기 안내를 노출하지 않는다', () => {
    render(<TastingEventLineupItem item={createItem(null)} order={1} />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(document.querySelector('.lucide-chevron-right')).toBeNull();
    expect(screen.getByText('글렌모렌지 10년')).toBeInTheDocument();
    expect(screen.queryByText('상세보기 >')).not.toBeInTheDocument();
  });
});
