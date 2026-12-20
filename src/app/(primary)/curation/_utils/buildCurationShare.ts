import { CURATION_V2_SPEC_CODES } from '@/api/curation-v2/constants';
import type {
  CurationV2DetailItem,
  ProgramDetailItem,
  TastingEventDetailItem,
} from '@/api/curation-v2/types';
import { ROUTES } from '@/constants/routes';
import type { ShareConfig } from '@/types/share';
import { getProgramSummary } from './parseProgramPayload';
import { parseTastingEventPayload } from './parseTastingEventPayload';

const DEFAULT_SHARE_IMAGE = '/images/og-image.png';

export interface CurationShare {
  config: ShareConfig;
  sheetTitle: string;
}

interface ShareCopy {
  description: string;
  buttonTitle: string;
  sheetTitle: string;
}

const joinFilledLabels = (labels: (string | null | undefined)[]) =>
  labels
    .map((label) => label?.trim())
    .filter(Boolean)
    .join(' · ');

const describeTastingEvent = (item: TastingEventDetailItem): ShareCopy => {
  const event = parseTastingEventPayload(item.payload);
  const dateTime = `${event.eventDateLabel} ${event.eventTimeLabel}`.trim();
  return {
    description: joinFilledLabels([
      dateTime,
      event.placeLabel,
      event.entryFeeLabel,
    ]),
    buttonTitle: '시음회 보기',
    sheetTitle: '이 시음회를 공유할까요?',
  };
};

const describeProgram = (item: ProgramDetailItem): ShareCopy => {
  const summary = getProgramSummary(item.payload);
  return {
    description: joinFilledLabels([
      summary.dateLabel,
      item.payload.placeName,
      summary.entryFeeLabel,
    ]),
    buttonTitle: '자세히 보기',
    sheetTitle: '이 프로그램을 공유할까요?',
  };
};

// 타입은 string이지만 운영 데이터에 설명이 null인 큐레이션이 있다.
const describeCuration = (item: CurationV2DetailItem): ShareCopy => ({
  description: item.description?.trim() ?? '',
  buttonTitle: '자세히 보기',
  sheetTitle: '이 큐레이션을 공유할까요?',
});

const describeBySpec = (item: CurationV2DetailItem): ShareCopy => {
  switch (item.spec?.code) {
    case CURATION_V2_SPEC_CODES.WHISKY_TASTING_EVENT:
      return describeTastingEvent(item as TastingEventDetailItem);
    case CURATION_V2_SPEC_CODES.PROGRAM:
      return describeProgram(item as ProgramDetailItem);
    default:
      return describeCuration(item);
  }
};

export const buildCurationShare = (
  item: CurationV2DetailItem,
  origin: string,
): CurationShare => {
  const { description, buttonTitle, sheetTitle } = describeBySpec(item);
  return {
    sheetTitle,
    config: {
      type: 'curation',
      contentId: String(item.id),
      title: item.name,
      description,
      imageUrl: item.coverImageUrl || DEFAULT_SHARE_IMAGE,
      linkUrl: `${origin}${ROUTES.CURATION.DETAIL(item.id)}`,
      buttonTitle,
    },
  };
};
