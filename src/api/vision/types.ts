export interface VisionQuota {
  limit: number;
  used: number;
  pending: number;
  remaining: number;
  resetsAt: string;
}

export interface VisionAlcohol {
  alcoholId: number;
  korName: string;
  engName: string;
  imageUrl: string | null;
  age: string | null;
}

export type VisionStage =
  | 'CHECKING_PHOTO'
  | 'READING_LABEL'
  | 'MATCHING'
  | 'FINALIZING';

export interface VisionCandidate extends VisionAlcohol {
  /** 스트림에만 포함되는 원점수이며 후보별 확률이 아니다. */
  decisionScore?: number | null;
}

export interface VisionLabel {
  name: string | null;
  age: number | null;
  visibleText: string | null;
}

export type VisionOutcome =
  | 'MATCHED'
  | 'CANDIDATES'
  | 'NO_MATCH'
  | 'NOT_BOTTLE'
  | 'UNREADABLE';

export interface VisionAnalysis {
  analysisId: number;
  outcome: VisionOutcome;
  alcohol: VisionAlcohol | null;
  candidates: VisionCandidate[];
  label: VisionLabel | null;
  registrationAvailable: boolean;
  registrationRequested: boolean;
  /** 상세 조회이거나 한도 조회에 실패하면 서버가 생략한다. */
  quota?: VisionQuota;
  /** 상세 조회에서만 내려오며 5분 뒤 만료된다. */
  photoUrl?: string;
}

export interface VisionRegistration {
  registrationId: number;
  analysisId: number;
}
