'use client';

import {
  Camera,
  Check,
  Clock3,
  CloudOff,
  Focus,
  Images,
  LoaderCircle,
  ScanText,
  TimerReset,
} from 'lucide-react';
import Button from '@/components/ui/Button/Button';
import ScanLayout from './ScanLayout';

const messages = {
  analyzing: [
    LoaderCircle,
    '위스키를 찾고 있어요',
    '라벨에 적힌 이름과 연산을 확인하고 있어요.',
  ],
  registered: [
    Check,
    '추가 요청을 접수했어요',
    '보내 주신 사진과 라벨 정보를 검토할게요.',
  ],
  UNREADABLE: [
    Focus,
    '글자가 잘 안 보여요',
    '빛이 반사되지 않게 각도를 바꾸고 초점을 맞춰 주세요.',
  ],
  NOT_BOTTLE: [
    ScanText,
    '위스키 라벨이 안 보여요',
    '앞면 라벨 전체가 보이게 찍어 주세요.',
  ],
  failed: [
    CloudOff,
    '검색을 마치지 못했어요',
    '다시 검색하면 한 장을 더 쓸 수 있어요.',
  ],
  pending: [
    Clock3,
    '마지막 사진을 확인 중이에요',
    '잠시 후 남은 장수를 다시 확인해 주세요.',
  ],
  exhausted: [TimerReset, '오늘 사진을 모두 썼어요', ''],
  quotaError: [
    CloudOff,
    '남은 장수를 확인하지 못했어요',
    '연결을 확인하고 다시 시도해 주세요.',
  ],
  restoreError: [
    CloudOff,
    '검색 결과를 불러오지 못했어요',
    '다시 불러와도 사진 장수는 줄지 않아요.',
  ],
  notFound: [
    ScanText,
    '검색 결과를 볼 수 없어요',
    '주소가 잘못됐거나 볼 수 없는 결과예요.',
  ],
  picker: [
    Camera,
    '사진으로 위스키 찾기',
    '앞면 라벨이 잘 보이는 사진 한 장을 선택해 주세요.',
  ],
} as const;

interface Props {
  onClose: () => void;
}

type State =
  | { state: 'analyzing' | 'registered' }
  | { state: 'exhausted'; resetText: string }
  | { state: 'pending' | 'quotaError' | 'restoreError'; onRefresh: () => void }
  | { state: 'notFound'; onRestart: () => void }
  | {
      state: 'picker';
      remaining: number;
      resetText: string;
      onCapture: () => void;
      onAlbum: () => void;
    }
  | {
      state: 'UNREADABLE' | 'NOT_BOTTLE' | 'failed';
      /** 한도를 확인하지 못했으면 undefined다. */
      remaining?: number;
      message?: string;
      charged?: boolean;
      onRetry: () => void;
      onAlbum: () => void;
    };

function actions(props: Props & State) {
  switch (props.state) {
    case 'analyzing':
      return null;
    case 'pending':
    case 'quotaError':
      return <Button onClick={props.onRefresh}>남은 장수 확인</Button>;
    case 'restoreError':
      return <Button onClick={props.onRefresh}>다시 불러오기</Button>;
    case 'notFound':
      return <Button onClick={props.onRestart}>새 사진으로 찾기</Button>;
    case 'registered':
    case 'exhausted':
      return <Button onClick={props.onClose}>돌아가기</Button>;
    case 'picker':
      return (
        props.remaining > 0 && (
          <>
            <Button onClick={props.onCapture}>
              <Camera size={18} />
              사진 촬영
            </Button>
            <Button variant="secondary" onClick={props.onAlbum}>
              <Images size={18} />
              앨범에서 선택
            </Button>
          </>
        )
      );
    default:
      return props.remaining !== 0 ? (
        <>
          <Button onClick={props.onRetry}>다시 찾기</Button>
          <Button variant="text" onClick={props.onAlbum}>
            앨범에서 선택
          </Button>
        </>
      ) : (
        <Button onClick={props.onClose}>돌아가기</Button>
      );
  }
}

export default function ScanFeedback(props: Props & State) {
  const [Icon, title, description] = messages[props.state];
  return (
    <ScanLayout
      onClose={props.onClose}
      title={props.state === 'registered' ? '위스키 추가 요청' : '라벨 스캔'}
      remaining={'remaining' in props ? props.remaining : undefined}
      actions={actions(props)}
    >
      <div className="my-auto flex flex-col items-center text-center">
        <div className="mb-24 grid size-80 place-items-center rounded-full bg-bg-brand-weak text-fg-brand">
          <Icon
            size={36}
            strokeWidth={1.7}
            className={
              props.state === 'analyzing'
                ? 'motion-safe:animate-spin'
                : undefined
            }
          />
        </div>
        <h1 className="text-21 font-bold">{title}</h1>
        <p className="mt-10 max-w-256 break-keep text-15 leading-relaxed text-fg-neutral-muted">
          {('message' in props && props.message) || description}
        </p>
        {'charged' in props && props.charged !== undefined && (
          <p className="mt-4 text-13 text-fg-neutral-muted">
            {props.charged
              ? '분석 횟수에서 1장이 차감됐어요.'
              : '분석 횟수는 차감되지 않았어요.'}
          </p>
        )}
        {'resetText' in props && (
          <p className="mt-4 text-13 text-fg-neutral-muted">
            {props.resetText}
          </p>
        )}
      </div>
    </ScanLayout>
  );
}
