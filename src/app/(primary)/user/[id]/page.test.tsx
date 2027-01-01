// eslint-disable-next-line import/no-extraneous-dependencies
import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { UserApi } from '@/api/user/user.api';
import User from './page';

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: '6' }),
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock('@/api/user/user.api', () => ({
  UserApi: {
    getUserInfo: jest.fn(() => new Promise(() => {})),
  },
}));

jest.mock('@/hooks/auth/useAuthSession', () => ({
  useAuthSession: () => ({ user: null, isLoggedIn: false }),
}));

jest.mock('@/store/modalStore', () => ({
  __esModule: true,
  default: () => ({
    handleModalState: jest.fn(),
    handleLoginModal: jest.fn(),
  }),
}));

jest.mock('@/queries/usePaginatedQuery', () => ({
  usePaginatedQuery: () => ({
    data: undefined,
    isLoading: false,
    error: null,
  }),
}));

jest.mock('@/components/ui/Layout/NavLayout', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  useNavLayout: () => ({ isNavigationVisible: true }),
}));

jest.mock('@/components/ui/Navigation/SubHeader', () => {
  const SubHeader = Object.assign(
    ({ children }: { children: ReactNode }) => <header>{children}</header>,
    {
      Left: ({ children }: { children: ReactNode }) => <div>{children}</div>,
      Right: ({ children }: { children: ReactNode }) => <div>{children}</div>,
      Logo: () => <span>logo</span>,
      Search: () => <span>search</span>,
      NotificationBell: () => <span>notification bell</span>,
      Menu: () => <span>menu</span>,
      Profile: () => <span>profile</span>,
    },
  );

  return { SubHeader };
});

jest.mock('@/components/domain/history/TimelinePreview', () => ({
  __esModule: true,
  default: () => <div>timeline</div>,
}));

jest.mock('@/components/ui/Button/PrimaryLinkButton', () => ({
  __esModule: true,
  default: () => <div>history link</div>,
}));

jest.mock('./_components/UserInfo', () => ({
  __esModule: true,
  default: () => <div>user info</div>,
}));

jest.mock('./_components/HistoryOverview', () => ({
  __esModule: true,
  default: () => <div>history overview</div>,
}));

describe('User profile page', () => {
  it('동적 경로의 사용자 ID로 프로필을 조회한다', () => {
    render(<User />);

    expect(UserApi.getUserInfo).toHaveBeenCalledWith({ userId: '6' });
  });

  it('프로필 화면의 기본 표면과 글자에 시맨틱 색상 토큰을 사용한다', () => {
    render(<User />);

    expect(screen.getByTestId('user-profile-page')).toHaveClass(
      'bg-bg-layer-default',
      'text-fg-neutral',
    );
  });
});
