'use client';

import Image from 'next/image';
import { ChevronRight } from 'lucide-react';
import type {
  VisionAlcohol as Product,
  VisionCandidate,
  VisionLabel,
} from '@/api/vision/types';
import ItemImage from '@/components/feature/List/_components/ItemImage';
import ItemInfo from '@/components/feature/List/_components/ItemInfo';
import ListItemLayout from '@/components/feature/List/ListItemLayout';
import Button from '@/components/ui/Button/Button';
import BaseImage from '@/components/ui/Display/BaseImage';
import Label from '@/components/ui/Display/Label';
import ScanLayout, { type ResultScroll } from './ScanLayout';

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
  label: VisionLabel | null;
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

const matchPercent = new Intl.NumberFormat('ko-KR', {
  style: 'percent',
  maximumFractionDigits: 1,
});

function Candidate({
  product,
  score,
  featured = false,
  onSelect,
}: Pick<Props, 'onSelect'> & {
  product: Product;
  score?: number | null;
  featured?: boolean;
}) {
  const { alcoholId, korName, engName, imageUrl, age } = product;
  const match = score == null ? null : `일치도 ${matchPercent.format(score)}`;
  const ageText = age && !korName.includes(age) ? age : null;
  const select = () => onSelect(alcoholId);

  if (featured) {
    return (
      <button
        type="button"
        data-candidate-id={alcoholId}
        onClick={select}
        className="mt-16 flex w-full shrink-0 items-center gap-12 text-left active:bg-bg-layer-default-pressed"
      >
        <ProductPhoto product={product} size={132} />
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          {match && (
            <Label
              name={match}
              styleClass="label-default mb-8 px-8 py-4 text-13 font-bold"
            />
          )}
          <strong className="block break-keep text-20">{korName}</strong>
          <span className="mt-4 block text-13 text-fg-neutral-muted">
            {engName.toUpperCase()}
          </span>
          {ageText && <span className="mt-4 block text-13">{ageText}</span>}
          <span className="mt-16 flex items-center gap-4 text-13 font-semibold">
            상세 보기 <ChevronRight aria-hidden size={16} />
          </span>
        </span>
      </button>
    );
  }

  return (
    <ListItemLayout className="shrink-0 py-0">
      <button
        type="button"
        data-candidate-id={alcoholId}
        onClick={select}
        className="flex w-full items-center gap-12 py-8 text-left active:bg-bg-layer-default-pressed"
      >
        <ItemImage
          key={imageUrl}
          src={imageUrl ?? ''}
          alt=""
          className="rounded-lg"
        />
        <div className="min-w-0 flex-1 space-y-8 break-keep [overflow-wrap:anywhere]">
          <ItemInfo korName={korName} engName={engName} length={null} />
          {ageText && <p className="text-13">{ageText}</p>}
          {match && (
            <p className="text-13 font-semibold text-fg-neutral-muted">
              {match}
            </p>
          )}
        </div>
      </button>
    </ListItemLayout>
  );
}

// 서버 순서를 유지하고, 첫 후보가 단독 최고점일 때만 대표로 보여 준다.
function hasTopMatch(candidates: VisionCandidate[]) {
  const [first, ...others] = candidates;
  const score = first?.decisionScore;
  return (
    others.length > 0 &&
    score != null &&
    score > 0 &&
    others.every(
      (item) => item.decisionScore == null || item.decisionScore < score,
    )
  );
}

function CandidateResults({
  candidates,
  onSelect,
}: Pick<Props, 'onSelect'> & { candidates: VisionCandidate[] }) {
  const featured = hasTopMatch(candidates) ? candidates[0] : null;
  const rows = featured ? candidates.slice(1) : candidates;

  return (
    <>
      <h1 className="whitespace-nowrap text-20 font-bold">
        {featured ? '가장 비슷한 위스키' : '어떤 위스키인가요?'}
      </h1>
      {featured && (
        <>
          <Candidate
            featured
            product={featured}
            score={featured.decisionScore}
            onSelect={onSelect}
          />
          <h2 className="mt-32 border-b border-stroke-neutral-subtle pb-8 text-16 font-bold">
            다른 후보
          </h2>
        </>
      )}
      {rows.map((product) => (
        <Candidate
          key={product.alcoholId}
          product={product}
          score={candidates.length > 1 ? product.decisionScore : undefined}
          onSelect={onSelect}
        />
      ))}
    </>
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
        <CandidateResults candidates={result.candidates} onSelect={onSelect} />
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
