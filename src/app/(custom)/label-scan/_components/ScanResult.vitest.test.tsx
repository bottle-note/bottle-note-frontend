import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ScanFeedback from './ScanFeedback';
import ScanResult, { RequestConfirmation } from './ScanResult';

vi.mock('@/components/ui/Display/BaseImage', () => ({ default: () => null }));

const props = {
  label: { name: 'Glen', age: null, visibleText: null },
  photoUrl: null,
  remaining: 0,
  registrationAvailable: true,
  registrationRequested: false,
  onSearch: vi.fn(),
  onRetry: vi.fn(),
  onSelect: vi.fn(),
  onRequest: vi.fn(),
  onClose: vi.fn(),
};

describe('라벨 결과 화면', () => {
  const showCandidates = (scores: (number | null)[]) => {
    const candidates = scores.map((decisionScore, index) => ({
      alcoholId: index + 1,
      korName: `후보 ${index + 1}`,
      engName: 'Glen',
      age: null,
      imageUrl: null,
      decisionScore,
    }));
    const onSelect = vi.fn();
    render(
      <ScanResult
        {...props}
        onSelect={onSelect}
        result={{ outcome: 'CANDIDATES', candidates }}
      />,
    );
    return onSelect;
  };

  it('단독 1위만 크게 보여 주고 나머지 후보도 직접 선택할 수 있다', () => {
    const onSelect = showCandidates([0.9, 0.06, 0.06, null]);
    expect(
      screen.getByRole('heading', { name: '가장 비슷한 위스키' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '다른 후보' }),
    ).toBeInTheDocument();
    const rows = screen.getAllByRole('link', { name: /후보 [0-9]/ });
    expect(rows).toHaveLength(4);
    expect(screen.queryByText('상세 보기')).toBeNull();
    expect(rows[0]).toHaveAttribute('href', '/alcohols/1');
    expect(rows[2]).toHaveAttribute('href', '/alcohols/3');
    expect(screen.queryByText(/비교해/)).toBeNull();
    expect(screen.queryByText('일치도')).toBeNull();
    expect(rows[0]).toHaveTextContent('일치도 90%');
    expect(rows[1]).toHaveTextContent('GLEN');
    expect(rows[1]).toHaveAccessibleName(/일치도 6%/);
    expect(rows[2]).toHaveAccessibleName(/일치도 6%/);
    expect(rows[3]).not.toHaveTextContent(/%/);
    expect(screen.queryByRole('meter')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
    fireEvent.click(rows[0]);
    expect(onSelect).toHaveBeenLastCalledWith(1);
    fireEvent.click(rows[2]);
    expect(onSelect).toHaveBeenLastCalledWith(3);
  });

  it('점수 합계로 나누지 않고 원점수를 각각 퍼센트로 표시한다', () => {
    showCandidates([1, 0.925, 0.03, 0]);
    expect(screen.getAllByText(/%$/).map((el) => el.textContent)).toEqual([
      '일치도 100%',
      '일치도 92.5%',
      '일치도 3%',
      '일치도 0%',
    ]);
  });

  it.each([
    [0.47, 0.47, 0.01],
    [0, 0, null],
    [null, null, null],
  ])(
    '공동 1위이거나 점수가 없으면 어느 후보도 대표로 표시하지 않는다 (%s, %s, %s)',
    (...scores) => {
      showCandidates(scores);
      expect(
        screen.getByRole('heading', { name: '어떤 위스키인가요?' }),
      ).toBeInTheDocument();
      expect(screen.queryByText('상세 보기')).toBeNull();
      expect(screen.queryByText('다른 후보')).toBeNull();
      expect(screen.queryByText('일치도')).toBeNull();
      expect(screen.queryByText('검색 후보')).toBeNull();
      expect(screen.queryByText(/비교해/)).toBeNull();
      if (scores[0] != null) {
        expect(screen.getAllByText(`일치도 ${scores[0] * 100}%`)).toHaveLength(
          2,
        );
      }
    },
  );

  it('서버 순서대로 표시하고 선택한 위스키 ID를 넘긴다', () => {
    const candidates = [31, 12].map((alcoholId) => ({
      alcoholId,
      korName: '위스키 ' + alcoholId,
      engName: 'Glen',
      age: null,
      imageUrl: null,
    }));
    render(
      <ScanResult {...props} result={{ outcome: 'CANDIDATES', candidates }} />,
    );
    expect(screen.queryByText(/비교해/)).toBeNull();
    expect(screen.queryByText(/장 남/)).toBeNull();
    const rows = screen.getAllByRole('link', { name: /위스키 [0-9]/ });
    expect(rows[0]).toHaveTextContent('31');
    expect(props.onSelect).not.toHaveBeenCalled();
    fireEvent.click(rows[1]);
    expect(props.onSelect).toHaveBeenCalledWith(12);
  });
  it.each([[0.96], [null, null], [undefined, undefined]])(
    '후보가 하나거나 점수가 없으면 일치도 없이 표시한다 (%s, %s)',
    (...scores) => {
      const candidates = scores.map((decisionScore, i) => ({
        alcoholId: i + 1,
        korName: '위스키 ' + i,
        engName: 'Glen',
        age: null,
        imageUrl: null,
        decisionScore,
      }));
      render(
        <ScanResult
          {...props}
          result={{ outcome: 'CANDIDATES', candidates }}
        />,
      );
      expect(screen.getAllByText(/^위스키 [0-9]/)).toHaveLength(scores.length);
      expect(screen.queryByText(/%|일치도/)).toBeNull();
      if (scores.length === 1) expect(screen.queryByText(/비교해/)).toBeNull();
    },
  );

  it('남은 장수가 없어도 추가 요청을 열고, 접수한 뒤에는 다시 요청할 수 없다', () => {
    const result = { outcome: 'NO_MATCH' } as const;
    const view = render(<ScanResult {...props} result={result} />);
    expect(screen.queryByText('다시 찾기')).toBeNull();
    expect(screen.queryByText(/라벨에서 읽은|장 남/)).toBeNull();
    expect(screen.queryByText(/숙성/)).toBeNull();
    fireEvent.click(screen.getByText('위스키 추가 요청'));
    expect(props.onRequest).toHaveBeenCalledOnce();
    view.rerender(
      <ScanResult {...props} result={result} registrationRequested />,
    );
    expect(screen.getByText('추가 요청을 접수했어요')).toBeInTheDocument();
    expect(screen.queryByText('위스키 추가 요청')).toBeNull();
    view.rerender(
      <ScanResult {...props} result={result} registrationAvailable={false} />,
    );
    expect(screen.queryByText('위스키 추가 요청')).toBeNull();
  });
  it('삭제된 위스키는 판독한 이름으로 검색한다', () => {
    render(
      <ScanResult {...props} result={{ outcome: 'MATCHED', alcohol: null }} />,
    );
    fireEvent.click(screen.getByText('이름으로 찾기'));
    expect(props.onSearch).toHaveBeenCalledWith('Glen');
  });
  it('접수 중에는 다시 제출할 수 없다', () => {
    render(
      <RequestConfirmation
        {...props}
        onBack={vi.fn()}
        onSubmit={vi.fn()}
        submitting
      />,
    );
    expect(screen.queryByText(/라벨 정보를 확인/)).toBeNull();
    expect(screen.getByText('요청을 보내고 있어요')).toBeDisabled();
  });
  it.each(['pending', 'quotaError'] as const)(
    '%s 상태는 한도만 다시 읽는다',
    (state) => {
      const onRefresh = vi.fn();
      render(
        <ScanFeedback state={state} onRefresh={onRefresh} onClose={vi.fn()} />,
      );
      fireEvent.click(screen.getByText('남은 장수 확인'));
      expect(onRefresh).toHaveBeenCalledOnce();
      expect(screen.queryByText('사진 촬영')).toBeNull();
    },
  );
});
