'use client';

import { useLayoutEffect, useState } from 'react';
import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import type { VisionAnalysis } from '@/api/vision/types';
import {
  getAuthSnapshot,
  subscribeAuthSession,
} from '@/lib/auth/session-store';

const key = ['vision', 'scan-return'] as const;

export interface ScanPosition {
  scrollTop: number;
  candidate?: { alcoholId: number; visibleTop: number };
}

interface ScanReturn {
  userId: number;
  detailId: number | null;
  position: ScanPosition;
  remaining?: number;
  analysis: VisionAnalysis;
}

// Q1. 상세로 이동할 때만 한 건을 남긴다. 복귀, 세션 변경, Query GC 중 가장 빠른 시점에 버린다.
export function rememberScanResult(client: QueryClient, result: ScanReturn) {
  const { analysis, userId } = result;
  client.removeQueries({ queryKey: key });
  client.setQueryData<ScanReturn>(key, {
    ...result,
    // 원본 사진 주소와 라벨 판독 내용은 복원용 데이터에 포함하지 않는다.
    analysis: {
      analysisId: analysis.analysisId,
      outcome: analysis.outcome,
      alcohol: analysis.alcohol,
      // 상세 조회와 같은 형태로 복원해 갱신 순간에 점수 강조가 깜빡이지 않게 한다.
      candidates: analysis.candidates.map(
        ({ alcoholId, korName, engName, age, imageUrl }) => ({
          alcoholId,
          korName,
          engName,
          age,
          imageUrl,
        }),
      ),
      registrationAvailable: analysis.registrationAvailable,
      registrationRequested: analysis.registrationRequested,
      label: null,
    },
  });

  const unsubscribeAuth = subscribeAuthSession(() => {
    if (getAuthSnapshot().session?.user.userId !== userId) {
      client.removeQueries({ queryKey: key });
    }
  });
  const unsubscribeCache = client.getQueryCache().subscribe((event) => {
    if (event.type === 'removed' && event.query.queryKey === key) {
      unsubscribeAuth();
      unsubscribeCache();
    }
  });
}

export function useScanReturn(userId: number, analysisId: number | null) {
  const client = useQueryClient();
  const [result] = useState(() => {
    const saved = client.getQueryData<ScanReturn>(key);
    if (saved?.userId === userId && saved.analysis.analysisId === analysisId) {
      return saved;
    }
  });

  useLayoutEffect(() => {
    client.removeQueries({ queryKey: key });
  }, [client]);
  return result;
}

// Q2. 리뷰 등에서 같은 상세로 다시 들어올 때는 진입 효과를 반복하지 않는다.
export function useScanDetailEntry(userId: number | null, alcoholId: string) {
  const client = useQueryClient();
  const [entry] = useState(() => {
    const saved = client.getQueryData<ScanReturn>(key);
    if (saved?.userId === userId && saved.detailId === Number(alcoholId)) {
      return saved.detailId;
    }
  });

  useLayoutEffect(() => {
    if (!entry) return;
    client.setQueryData<ScanReturn>(
      key,
      (saved) => saved && { ...saved, detailId: null },
    );
  }, [client, entry]);
  return entry === Number(alcoholId);
}
