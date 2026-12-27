import { apiClient } from '@/shared/api/apiClient';
import { ApiResponse } from '@/api/_shared/types';
import { readAnalysisStream } from './analysisStream';
import type {
  VisionAnalysis,
  VisionQuota,
  VisionRegistration,
  VisionStage,
} from './types';

export const VisionApi = {
  /** 오늘 남은 라벨 분석 횟수를 조회합니다. */
  async getQuota(): Promise<VisionQuota> {
    const response =
      await apiClient.get<ApiResponse<VisionQuota>>('/vision/quota');
    return response.data;
  },

  /** 사진 한 장을 분석합니다. 호출할 때마다 한 장을 쓸 수 있으므로 자동으로 재시도하지 않습니다. */
  async analyzePhoto(
    photo: File,
    onProgress: (stage: VisionStage) => void,
    signal: AbortSignal,
  ): Promise<VisionAnalysis> {
    const formData = new FormData();
    formData.append('photo', photo);
    const response = await apiClient.post<Response>(
      '/vision/analyses/stream',
      formData,
      { responseType: 'event-stream', signal },
    );
    return readAnalysisStream(response, onProgress);
  },

  /** 저장된 분석 결과를 조회합니다. 횟수를 차감하지 않습니다. */
  async getAnalysis(analysisId: number): Promise<VisionAnalysis> {
    const response = await apiClient.get<ApiResponse<VisionAnalysis>>(
      `/vision/analyses/${analysisId}`,
    );
    return response.data;
  },

  /** 분석 결과로 위스키 추가를 요청합니다. 같은 ID는 한 번만 접수됩니다. */
  async requestRegistration(analysisId: number): Promise<VisionRegistration> {
    const response = await apiClient.post<ApiResponse<VisionRegistration>>(
      '/vision/registration-requests',
      { analysisId },
    );
    return response.data;
  },
};
