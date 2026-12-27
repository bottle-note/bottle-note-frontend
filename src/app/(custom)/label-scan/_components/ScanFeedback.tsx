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
import type { VisionStage } from '@/api/vision/types';
import Button from '@/components/ui/Button/Button';
import ScanLayout from './ScanLayout';

const stageMessages: Record<VisionStage, string> = {
  CHECKING_PHOTO: '사진을 확인하고 있어요',
  READING_LABEL: '제품명과 숙성 연수를 읽고 있어요',
  MATCHING: '위스키를 찾고 있어요',
  FINALIZING: '결과를 저장하고 있어요',
};

const messages = {
  analyzing: [LoaderCircle, '사진을 준비하고 있어요'],
  registered: [Check, '추가 요청을 접수했어요'],
  UNREADABLE: [Focus, '글자가 잘 안 보여요', '빛을 피해 초점을 맞춰 주세요'],
  NOT_BOTTLE: [ScanText, '위스키 라벨이 안 보여요', '앞면 라벨을 찍어 주세요'],
  failed: [CloudOff, '검색을 마치지 못했어요'],
  pending: [Clock3, '마지막 사진을 확인 중이에요'],
  exhausted: [TimerReset, '오늘 사진을 모두 썼어요'],
  quotaError: [CloudOff, '남은 장수를 확인할 수 없어요'],
  restoreError: [CloudOff, '결과를 불러오지 못했어요'],
  notFound: [ScanText, '검색 결과를 볼 수 없어요'],
  picker: [Camera, '사진으로 찾기'],
} as const;

interface Props {
  onClose: () => void;
}

type State =
  | { state: 'analyzing'; stage?: VisionStage }
  | { state: 'registered' }
  | { state: 'exhausted'; resetText: string }
  | { state: 'pending' | 'quotaError' | 'restoreError'; onRefresh: () => void }
  | { state: 'notFound'; onRestart: () => void }
  | {
      state: 'picker';
      remaining: number;
      onCapture: () => void;
      onAlbum: () => void;
    }
  | {
      state: 'UNREADABLE' | 'NOT_BOTTLE' | 'failed';
      /** 한도를 확인하지 못했으면 undefined다. */
      remaining?: number;
      message?: string;
      charged?: boolean;
      checkingQuota?: boolean;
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
          <Button disabled={props.checkingQuota} onClick={props.onRetry}>
            다시 찾기
          </Button>
          <Button
            variant="text"
            disabled={props.checkingQuota}
            onClick={props.onAlbum}
          >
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
  const progress =
    props.state === 'analyzing' && props.stage
      ? stageMessages[props.stage]
      : undefined;
  const hint =
    props.state === 'picker' && props.remaining === 1
      ? '오늘 1장 남았어요'
      : props.state === 'exhausted'
        ? props.resetText
        : description;
  return (
    <ScanLayout
      onClose={props.onClose}
      title={props.state === 'registered' ? '위스키 추가 요청' : '라벨 스캔'}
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
        <h1 className="whitespace-nowrap text-21 font-bold">
          {progress ?? title}
        </h1>
        {hint && (
          <p className="mt-10 whitespace-nowrap text-15 text-fg-neutral-muted">
            {hint}
          </p>
        )}
        {'message' in props && props.message && (
          <p className="mt-10 max-w-full break-words text-15 text-fg-neutral">
            {props.message}
          </p>
        )}
        {'charged' in props && props.charged !== undefined && (
          <p className="mt-4 text-13 text-fg-neutral-muted">
            {props.charged
              ? '분석 횟수에서 1장이 차감됐어요.'
              : '분석 횟수는 차감되지 않았어요.'}
          </p>
        )}
      </div>
    </ScanLayout>
  );
}
