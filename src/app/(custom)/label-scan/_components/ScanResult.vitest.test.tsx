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
    expect(
      screen.getByText('제품명과 숙성 연수를 비교해 보세요.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/장 남/)).toBeNull();
    const rows = screen.getAllByRole('button', { name: /위스키 [0-9]/ });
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
      expect(screen.queryByRole('meter')).toBeNull();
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
