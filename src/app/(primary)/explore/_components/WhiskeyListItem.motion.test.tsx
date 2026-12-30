import { render, screen, fireEvent } from '@testing-library/react';
import {
  observeHistory,
  routeCommitted,
  returnWithMotion,
} from '@/lib/motion/routeMotion';
import type { ExploreAlcohol } from '@/types/Explore';
import WhiskeyListItem from './WhiskeyListItem';

const mockPush = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push: mockPush }) }));
const whisky = {
  alcoholId: 9030,
  korName: '글렌모렌지 어코드 12년',
  engName: 'The Accord',
  alcoholUrlImg: '/bottle.png',
  korCategory: '싱글 몰트',
  abv: '43',
  rating: 4,
  totalRatingsCount: 3,
} as ExploreAlcohol;

it('위스키 링크로 상세를 한 번 열고 돌아오면 검색 목록의 읽던 위치를 복원한다', () => {
  const stop = observeHistory();
  const scroll = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const position = jest.replaceProperty(window, 'scrollY', 420);
  const from = '/explore?tab=EXPLORER_WHISKEY&keyword=글렌';
  try {
    window.history.replaceState(null, '', from);
    render(<WhiskeyListItem content={whisky} />);
    const link = screen.getByRole('link', { name: /글렌모렌지/ });
    expect(link).toHaveAttribute('href', '/alcohols/9030');
    fireEvent.click(link);
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/alcohols/9030');
    window.history.pushState(null, '', '/alcohols/9030');
    routeCommitted('/alcohols/9030');
    returnWithMotion(() => {
      window.history.replaceState(null, '', from);
      routeCommitted('/explore');
    });
    expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ top: 420 }));
  } finally {
    stop();
    position.restore();
    scroll.mockRestore();
  }
});
