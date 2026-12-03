import React from 'react';

interface JsonLdProps {
  data: Record<string, any>;
}

// 사용자 입력이 든 값의 `</script>`가 script 태그를 닫지 못하도록 `<`를 이스케이프한다.
export function serializeJsonLd(data: Record<string, any>) {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export default function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
