'use client';

import Image from 'next/image';
import { ChevronRight } from 'lucide-react';
import type {
  VisionAlcohol as Product,
  VisionCandidate,
} from '@/api/vision/types';
import Button from '@/components/ui/Button/Button';
import BaseImage from '@/components/ui/Display/BaseImage';
import ScanLayout, { type ResultScroll } from './ScanLayout';

interface Label {
  name: string | null;
  age: number | null;
  visibleText: string | null;
}

type Result =
  | { outcome: 'MATCHED'; alcohol: Product | null }
  | { outcome: 'CANDIDATES'; candidates: VisionCandidate[] }
  | { outcome: 'NO_MATCH' };

interface Props {
  scroll?: ResultScroll;
  restoring?: boolean;
  checkingQuota?: boolean;
  onRefresh?: () => void;
  result: Result;
  label: Label | null;
  photoUrl: string | null;
  onPhotoError?: () => void;
  /** 한도를 확인하지 못했으면 undefined다. */
  remaining?: number;
  registrationAvailable: boolean;
  registrationRequested: boolean;
  onSelect: (alcoholId: number) => void;
  onSearch: (name: string) => void;
  onRequest: () => void;
  onClose: () => void;
  onRetry: () => void;
}

function ProductPhoto({ product, size }: { product: Product; size: number }) {
  return (
    <div className="shrink-0">
      <BaseImage
        key={product.imageUrl}
        src={product.imageUrl ?? ''}
        alt={product.korName}
        className="object-contain"
        rounded="rounded-xl"
        width={size}
        height={size}
        backgroundClassName="bg-palette-static-white"
      />
    </div>
  );
}

function MatchScore({ score }: { score: number }) {
  return (
    <span className="mt-8 flex items-center gap-8 text-12 text-fg-neutral-muted">
      일치도
      <span
        role="meter"
        aria-label="라벨 일치도"
        aria-valuemin={0}
        aria-valuemax={1}
        aria-valuenow={score}
        aria-valuetext={`1점 만점에 ${score}점`}
        className="h-4 flex-1 overflow-hidden rounded-full bg-bg-neutral-weak"
      >
        <span
          className="block h-full rounded-full bg-bg-brand-strong"
          style={{ width: `${score * 100}%` }}
        />
      </span>
    </span>
  );
}

function Candidate({
  product,
  score,
  onSelect,
}: Pick<Props, 'onSelect'> & { product: Product; score?: number | null }) {
  return (
    <button
      onClick={() => onSelect(product.alcoholId)}
      className="flex w-full items-center gap-16 border-b border-stroke-neutral-basement py-16 text-left"
    >
      <ProductPhoto product={product} size={76} />
      <span className="min-w-0 flex-1 break-words">
        <strong className="block text-16">{product.korName}</strong>
        <span className="mt-4 block text-13 text-fg-neutral-muted">
          {product.engName}
        </span>
        {product.age && !product.korName.includes(product.age) && (
          <span className="mt-4 block text-13 text-fg-brand">
            {product.age}
          </span>
        )}
        {score != null && <MatchScore score={score} />}
      </span>
      <ChevronRight className="shrink-0 text-fg-neutral-muted" size={20} />
    </button>
  );
}

function LabelInfo({
  label,
  photoUrl,
  onPhotoError,
}: Pick<Props, 'label' | 'photoUrl' | 'onPhotoError'>) {
  return (
    <div className="mt-24 flex flex-col gap-16">
      {photoUrl && (
        <div className="relative h-208 overflow-hidden rounded-2xl bg-bg-neutral-weak">
          <Image
            fill
            unoptimized
            className="object-contain"
            src={photoUrl}
            alt="선택한 라벨 사진"
            onError={onPhotoError}
          />
        </div>
      )}
      <div className="break-words">
        {label?.name && <h2 className="text-18 font-bold">{label.name}</h2>}
        {label?.age != null && (
          <p className="mt-6 text-15 text-fg-neutral-muted">
            숙성 {label.age}년
          </p>
        )}
        {label?.visibleText && (
          <p className="mt-12 whitespace-pre-line text-13 leading-relaxed text-fg-neutral-muted">
            {label.visibleText}
          </p>
        )}
      </div>
    </div>
  );
}

export function RequestConfirmation({
  label,
  photoUrl,
  onPhotoError,
  onBack,
  onClose,
  onSubmit,
  submitting,
}: Pick<Props, 'label' | 'photoUrl' | 'onPhotoError' | 'onClose'> & {
  onBack: () => void;
  onSubmit: () => void;
  submitting: boolean;
}) {
  return (
    <ScanLayout
      title="위스키 추가 요청"
      onBack={onBack}
      onClose={onClose}
      actions={
        <Button onClick={onSubmit} disabled={submitting}>
          {submitting ? '요청을 보내고 있어요' : '추가 요청 보내기'}
        </Button>
      }
    >
      <h1 className="whitespace-nowrap text-22 font-bold">
        이 위스키를 요청할까요?
      </h1>
      <LabelInfo
        label={label}
        photoUrl={photoUrl}
        onPhotoError={onPhotoError}
      />
    </ScanLayout>
  );
}

export default function ScanResult({
  result,
  scroll,
  restoring,
  checkingQuota,
  onRefresh,
  label,
  photoUrl,
  onPhotoError,
  remaining,
  registrationAvailable,
  registrationRequested,
  onSelect,
  onRequest,
  onClose,
  onRetry,
  onSearch,
}: Props) {
  const retry = remaining !== 0 && (
    <Button variant="text" disabled={checkingQuota} onClick={onRetry}>
      다시 찾기
    </Button>
  );
  if (result.outcome === 'MATCHED') {
    const product = result.alcohol;
    const name = product?.korName || label?.name || '';
    return (
      <ScanLayout
        title="검색 결과"
        scroll={scroll}
        onClose={onClose}
        actions={
          <>
            {product ? (
              <Button onClick={() => onSelect(product.alcoholId)}>
                위스키 상세 보기
              </Button>
            ) : (
              <Button onClick={() => onSearch(name)}>이름으로 찾기</Button>
            )}
            {onRefresh && (
              <Button variant="text" onClick={onRefresh}>
                다시 불러오기
              </Button>
            )}
            {retry}
          </>
        }
      >
        <div className="my-auto flex flex-col items-center gap-20 text-center">
          {product && <ProductPhoto product={product} size={232} />}
          <div className="max-w-full">
            <h1 className="break-words text-22 font-bold">
              {name || '위스키를 찾을 수 없어요'}
            </h1>
            {product?.engName && (
              <p className="mt-8 break-words text-15 text-fg-neutral-muted">
                {product.engName}
              </p>
            )}
          </div>
        </div>
      </ScanLayout>
    );
  }

  const request = onRefresh ? (
    <Button variant="secondary" onClick={onRefresh}>
      다시 불러오기
    </Button>
  ) : registrationRequested ? (
    <p className="py-12 text-center text-15 font-bold">
      추가 요청을 접수했어요
    </p>
  ) : (
    registrationAvailable && (
      <Button
        disabled={restoring}
        onClick={onRequest}
        variant={result.outcome === 'CANDIDATES' ? 'secondary' : 'primary'}
      >
        위스키 추가 요청
      </Button>
    )
  );
  return (
    <ScanLayout
      title="검색 결과"
      scroll={scroll}
      onClose={onClose}
      actions={
        <>
          {request}
          {retry}
        </>
      }
    >
      {result.outcome === 'CANDIDATES' ? (
        <>
          <h1 className="whitespace-nowrap text-22 font-bold">
            어떤 위스키인가요?
          </h1>
          {result.candidates.length > 1 && (
            <p className="mt-8 break-keep text-15 text-fg-neutral-muted">
              제품명과 숙성 연수를 비교해 보세요.
            </p>
          )}
          {result.candidates.map((product) => (
            <Candidate
              key={product.alcoholId}
              product={product}
              score={
                result.candidates.length > 1 ? product.decisionScore : undefined
              }
              onSelect={onSelect}
            />
          ))}
        </>
      ) : (
        <>
          <h1 className="whitespace-nowrap text-22 font-bold">
            일치하는 위스키가 없어요
          </h1>
          <LabelInfo
            label={label}
            photoUrl={photoUrl}
            onPhotoError={onPhotoError}
          />
        </>
      )}
    </ScanLayout>
  );
}
