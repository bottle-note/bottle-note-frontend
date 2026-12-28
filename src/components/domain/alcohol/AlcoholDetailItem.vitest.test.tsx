import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AlcoholDetailItem from './AlcoholDetailItem';

const alcohol = {
  alcoholId: 31,
  korName: '글렌',
  engName: 'Glen',
  imageUrl: '/bottle.svg',
};

describe('주류 상세 카드와 목록', () => {
  it.each(['card', 'row'] as const)(
    '%s는 이미지와 정보, 화살표가 하나의 상세 링크로 동작한다',
    (variant) => {
      const onNavigate = vi.fn();
      render(
        <AlcoholDetailItem
          variant={variant}
          alcohol={alcohol}
          description="12년"
          highlight="일치도 90%"
          onNavigate={onNavigate}
        />,
      );
      const link = screen.getByRole('link');
      expect(link).toHaveAttribute('href', '/alcohols/31');
      expect(link).toHaveAccessibleName(/글렌 GLEN 12년/);
      expect(within(link).getByText('일치도 90%')).toBeVisible();
      expect(within(link).getByAltText('')).toBeInTheDocument();
      expect(link.querySelector('a,button,article,[tabindex]')).toBeNull();
      const arrow = link.querySelector('svg')!;
      expect(arrow).toHaveAttribute('aria-hidden', 'true');
      fireEvent.click(arrow);
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith(31);
    },
  );

  it('간결한 목록은 한글명과 제품 정보를 남기고 영문명을 생략한다', () => {
    render(
      <AlcoholDetailItem
        alcohol={alcohol}
        variant="compact"
        description="싱글 몰트"
      />,
    );
    const link = screen.getByRole('link', { name: '글렌 싱글 몰트' });
    expect(link).toHaveAttribute('href', '/alcohols/31');
    expect(screen.queryByText('GLEN')).toBeNull();
  });

  it('추가 정보가 없어도 이름과 상세 주소를 제공한다', () => {
    render(<AlcoholDetailItem alcohol={alcohol} variant="row" />);
    const link = screen.getByRole('link', { name: '글렌 GLEN' });
    expect(link).toHaveAttribute('href', '/alcohols/31');
    expect(screen.queryByText(/일치도/)).toBeNull();
  });

  it('지정한 상세 주소와 클릭 집계를 유지하고 찜은 별도로 동작한다', () => {
    const select = vi.fn();
    const pick = vi.fn();
    const onNavigate = vi.fn();
    render(
      <AlcoholDetailItem
        variant="row"
        alcohol={{ ...alcohol, path: '/alcohols/31?from=home' }}
        imageBadge="01"
        action={<button onClick={pick}>찜</button>}
        onClick={select}
        onNavigate={onNavigate}
        footer={<p>피트</p>}
      >
        평점 4.1
      </AlcoholDetailItem>,
    );
    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/alcohols/31?from=home');
    expect(link).toHaveAccessibleName(/01 글렌 GLEN 평점 4.1 피트/);
    fireEvent.click(screen.getByRole('button', { name: '찜' }));
    expect(pick).toHaveBeenCalledOnce();
    expect(select).not.toHaveBeenCalled();
    expect(onNavigate).not.toHaveBeenCalled();
    fireEvent.click(within(link).getByText('피트'));
    expect(select).toHaveBeenCalledOnce();
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(31);
    expect(pick).toHaveBeenCalledOnce();
  });

  it('새 탭을 열면 현재 화면의 이동 처리를 실행하지 않는다', () => {
    const onNavigate = vi.fn();
    render(
      <AlcoholDetailItem
        alcohol={alcohol}
        variant="card"
        onNavigate={onNavigate}
      />,
    );
    const link = screen.getByRole('link');
    // 브라우저의 새 탭 열기 직전, 컴포넌트가 기본 동작을 취소했는지 확인한다.
    const observeClick = vi.fn((event: MouseEvent) => {
      const canceled = event.defaultPrevented;
      event.preventDefault();
      return canceled;
    });
    document.addEventListener('click', observeClick, { once: true });
    fireEvent.click(link, { metaKey: true });
    expect(observeClick).toHaveReturnedWith(false);
    expect(onNavigate).not.toHaveBeenCalled();
  });
});
