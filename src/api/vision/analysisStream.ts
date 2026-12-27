import { ApiError } from '@/utils/ApiError';
import type { VisionAnalysis, VisionStage } from './types';

function parseEvent(frame: string) {
  let name = '';
  const data: string[] = [];
  for (const line of frame.split(/\r?\n/)) {
    if (line.startsWith('event:')) name = line.slice(6).trim();
    if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
  }
  return { name, data: data.join('\n') };
}

function parseResult(data: string): VisionAnalysis {
  const result: VisionAnalysis = JSON.parse(data);
  if (
    !Number.isSafeInteger(result.analysisId) ||
    !['MATCHED', 'CANDIDATES', 'NO_MATCH', 'UNREADABLE', 'NOT_BOTTLE'].includes(
      result.outcome,
    ) ||
    !Array.isArray(result.candidates)
  ) {
    throw new Error('Invalid analysis result');
  }
  return result;
}

export async function readAnalysisStream(
  response: Response,
  onProgress: (stage: VisionStage) => void,
): Promise<VisionAnalysis> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Missing analysis stream');
  const decoder = new TextDecoder();
  let pending = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error('Analysis stream ended without a result');

      // 한글 한 글자나 이벤트 경계도 두 청크에 걸쳐 올 수 있다.
      const frames = (pending + decoder.decode(value, { stream: true })).split(
        /\r?\n\r?\n/,
      );
      pending = frames.pop() ?? '';
      for (const frame of frames) {
        const { name, data } = parseEvent(frame);
        if (name === 'completed') return parseResult(data);
        if (name === 'error') {
          const { errors, meta } = JSON.parse(data);
          const error = errors?.[0];
          throw new ApiError(error?.message ?? '', response, error?.code, meta);
        }
        if (name === 'progress') onProgress(JSON.parse(data).stage);
      }
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
