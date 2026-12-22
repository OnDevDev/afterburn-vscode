export interface Limit {
  title: string;
  /** 사용률 0-100 */
  percent: number;
  /** 초기화 시각 (epoch ms) */
  resetsAt?: number;
}

export interface Usage {
  limits: Limit[];
  /** 값이 측정된 시각 (epoch ms) */
  measuredAt: number;
  plan?: string;
}
