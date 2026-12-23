export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  NOTIFICATIONS: '/notifications',
  SIGNUP: '/signup',
  WHISKEY_TAROT: '/whiskey-tarot',
  WHISKEY_MBTI: '/whiskey-mbti',
  BARTENDER_NOTE: '/bartender-note',
  LABEL_SCAN: '/label-scan',
  OAUTH: {
    KAKAO: '/oauth/kakao',
  },
  SEARCH: {
    INPUT: '/search/input',
  },
  ALCOHOL: {
    DETAIL: (id: string | number) => `/alcohols/${id}`,
    REVIEWS: (id: string | number) => `/alcohols/${id}/reviews`,
  },
  EXPLORE: {
    BASE: '/explore',
    WHISKEY_SEARCH: (keyword?: string) =>
      `/explore?tab=EXPLORER_WHISKEY${keyword ? `&keyword=${encodeURIComponent(keyword)}` : ''}`,
    WHISKEY_BY_DISTILLERY: (distilleryId: number) =>
      `/explore?tab=EXPLORER_WHISKEY&distilleryId=${distilleryId}`,
    // 검색창에 바로 입력할 수 있게 포커스한 상태로 연다
    WHISKEY_SEARCH_FOCUSED: '/explore?tab=EXPLORER_WHISKEY&focus=search',
  },
  CURATION: {
    BASE: '/curation',
    DETAIL: (id: string | number) => `/curation/${id}`,
  },
  HISTORY: {
    BASE: '/history',
  },
  IMPORT_CLEARANCE: {
    BASE: '/import-clearance',
    ALCOHOL: (id: string | number) => `/import-clearance/alcohol/${id}`,
    IMPORTER: (id: string | number) => `/import-clearance/importer/${id}`,
    // 기존 호환성
    DETAIL: (id: string | number) => `/import-clearance/alcohol/${id}`,
  },
  REVIEW: {
    BASE: '/review',
    REGISTER_BASE: '/review/register',
    DETAIL: (id: string | number) => `/review/${id}`,
    REGISTER: (id: string | number) => `/review/register?alcoholId=${id}`,
    MODIFY: (reviewId: string | number) =>
      `/review/modify?reviewId=${reviewId}`,
  },
  USER: {
    BASE: (id: string | number) => `/user/${id}`,
    EDIT: (id: string | number) => `/user/${id}/edit`,
    MY_BOTTLE: (id: string | number) => `/user/${id}/my-bottle`,
    FOLLOW: (id: string | number, type: 'follower' | 'following') =>
      `/user/${id}/follow?type=${type}`,
  },
  SETTINGS: {
    BASE: '/settings',
    MARKETING_CONSENT: '/settings/marketing-consent',
    NOTIFICATIONS: '/settings/notifications',
  },
  AGREEMENTS: '/agreements',
  LEGAL: {
    MARKETING_CONSENT: '/marketing-consent',
    PRIVACY_COLLECTION_USE: '/privacy-collection-use',
    PRIVACY_POLICY: '/privacy-policy',
    TERMS: '/terms',
  },
  INQUIRE: {
    BASE: '/inquire',
    REGISTER: '/inquire/register',
  },
  REPORT: {
    USER: (userId: string | number) => `/report?type=user&userId=${userId}`,
    REVIEW: (reviewId: string | number) =>
      `/report?type=review&reviewId=${reviewId}`,
  },

  // Error routes
  ERROR: '/error',
} as const;
