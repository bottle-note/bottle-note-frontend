'use client';

import { AlcoholsApi } from '@/api/alcohol/alcohol.api';
import { useAuthSession } from '@/hooks/auth/useAuthSession';
import { useDebouncedToggle } from '@/hooks/useDebouncedToggle';
import { trackGA4Event } from '@/utils/analytics/ga4';
import type { FeatureSource } from '@/utils/analytics/types';
import SemanticIcon from '@/components/ui/Display/SemanticIcon';

const PICK_DEBOUNCE_DELAY_MS = 500;

interface Props {
  isPicked: boolean;
  handleUpdatePicked?: () => void;
  onApiSuccess?: () => void;
  onApiError?: () => void;
  handleNotLogin: () => void;
  pickBtnName?: string;
  tone?: 'brand' | 'neutral' | 'brandContrast';
  size?: number;
  touchTarget?: boolean;
  alcoholId: number;
  alcoholName?: string;
  fontSize?: string;
  source?: FeatureSource;
}

const AlcoholPickButton = ({
  isPicked,
  handleUpdatePicked,
  onApiSuccess,
  onApiError,
  handleNotLogin,
  alcoholId,
  alcoholName = '',
  pickBtnName,
  tone = 'brandContrast',
  size = 18,
  touchTarget = false,
  fontSize = 'text-12',
  source,
}: Props) => {
  const { isLoggedIn } = useAuthSession();

  const { handleToggle } = useDebouncedToggle({
    isToggled: isPicked,
    apiCall: async ({ id, state }) => {
      await AlcoholsApi.putPick({ alcoholId: id, isPicked: state });
    },
    id: alcoholId,
    debounceDelay: PICK_DEBOUNCE_DELAY_MS,
    onApiSuccess,
    onApiError,
    errorMessage: '찜하기 업데이트에 실패했습니다. 다시 시도해주세요.',
  });

  const handleClick = async () => {
    if (!isLoggedIn) {
      handleNotLogin();
      return;
    }

    if (!handleUpdatePicked) {
      return;
    }

    handleUpdatePicked();
    const newPickState = !isPicked;
    trackGA4Event('add_to_picks', {
      alcohol_id: String(alcoholId),
      alcohol_name: alcoholName,
      action: newPickState ? 'add' : 'remove',
      ...(source && { entry_source: source }),
    });
    handleToggle(newPickState);
  };
  const iconType = isPicked ? 'filled' : 'outlined';

  return (
    <button
      className={`${
        tone === 'brand'
          ? 'text-fg-brand'
          : tone === 'neutral'
            ? 'text-fg-neutral-muted'
            : 'text-fg-brand-contrast'
      } ${
        pickBtnName
          ? 'flex items-center space-x-3'
          : touchTarget
            ? 'grid size-44 place-items-center rounded-lg active:bg-bg-layer-default-pressed focus-visible:outline focus-visible:outline-2 focus-visible:outline-stroke-focus-ring'
            : 'justify-self-end row-start-3'
      }`}
      onClick={handleClick}
      aria-label={isPicked ? '찜 취소' : '찜하기'}
    >
      <SemanticIcon
        src={`/icon/pick-${iconType}-subcoral.svg`}
        width={size}
        height={size}
      />
      {pickBtnName && (
        <p className={`${fontSize} font-normal`}>{pickBtnName}</p>
      )}
    </button>
  );
};

export default AlcoholPickButton;
