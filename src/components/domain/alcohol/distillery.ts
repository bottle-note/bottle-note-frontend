// 증류소를 모르는 위스키에 들어오는 자리 표시 값이라 같은 증류소로 묶지 않는다
const PLACEHOLDER_DISTILLERY_NAMES = ['ETC', '-'];

export const isKnownDistillery = (name?: string) =>
  !!name && !PLACEHOLDER_DISTILLERY_NAMES.includes(name.trim());

// "스자키 증류소"처럼 이름에 이미 들어간 경우가 있어 겹쳐 붙이지 않는다
export const toDistilleryLabel = (name: string) =>
  /(증류소|디스틸러리)$/.test(name) ? name : `${name} 증류소`;
