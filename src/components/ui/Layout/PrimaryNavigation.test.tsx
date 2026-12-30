import { fireEvent, render, screen } from '@testing-library/react';
import PrimaryNavigation from './PrimaryNavigation';
import { FixedDetailHeader, ShareButton } from '../Navigation/PageHeader';

let mockPath = '/';
jest.mock('next/navigation', () => ({ usePathname: () => mockPath }));
jest.mock('@/components/ui/Navigation/AutoHideLogoHeader', () => () => (
  <header>로고</header>
));
jest.mock('@/components/ui/Navigation/Navbar', () => () => <nav>하단 탭</nav>);
jest.mock('@/components/ui/Navigation/SubHeader', () => ({
  SubHeader: () => null,
}));

it('목록과 상세 사이에 하단 탭을 한 번만 그리며 작성 화면에서 숨긴다', () => {
  const shell = <PrimaryNavigation>본문</PrimaryNavigation>;
  const { rerender } = render(shell);
  const bar = screen.getByRole('navigation');
  expect(screen.getByText('로고')).toBeVisible();
  for (const path of [
    '/explore',
    '/alcohols/7',
    '/curation',
    '/import-clearance',
    '/review/123',
    '/history',
    '/user/9',
  ]) {
    mockPath = path;
    rerender(<PrimaryNavigation>{path}</PrimaryNavigation>);
    expect(screen.getByRole('navigation')).toBe(bar);
  }
  for (const path of [
    '/review/register',
    '/review/modify',
    '/curation/12',
    '/import-clearance/alcohol/1',
    '/alcohols/7/reviews',
    '/settings',
    '/search/input',
  ]) {
    mockPath = path;
    rerender(<PrimaryNavigation>{path}</PrimaryNavigation>);
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByText('로고')).toBeNull();
  }
});

it('상세 헤더가 바뀌면 이전 제목과 공유 대상이 남지 않는다', () => {
  const first = jest.fn(),
    second = jest.fn(),
    back = jest.fn();
  const { rerender } = render(
    <FixedDetailHeader
      title="시음회"
      onBack={back}
      right={<ShareButton onClick={first} />}
    />,
  );
  expect(screen.getByText('시음회')).toBeVisible();
  rerender(
    <FixedDetailHeader
      onBack={back}
      right={<ShareButton onClick={second} />}
    />,
  );
  expect(screen.queryByText('시음회')).toBeNull();
  fireEvent.click(screen.getByLabelText('공유하기'));
  fireEvent.click(screen.getByLabelText('뒤로가기'));
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
  expect(back).toHaveBeenCalledTimes(1);
});

jest.mock(
  '@/components/ui/Display/AutoMarqueeText',
  () =>
    ({ text }: { text: string }) => <span>{text}</span>,
);
