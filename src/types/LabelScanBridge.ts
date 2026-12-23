export type LabelScanSource = 'camera' | 'album';

export interface LabelScanRequest {
  remaining: number;
  resetsAt: string;
  source: LabelScanSource;
}

export type LabelScanResult =
  | { status: 'success'; mimeType: string; base64: string }
  | { status: 'cancelled' }
  | { status: 'error'; code: string };
