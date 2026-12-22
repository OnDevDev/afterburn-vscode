export interface Limit {
  /** 한도 기간(분). 모르는 기간이면 도구가 준 이름 그대로. */
  window: number | string;
  /** 한도가 적용되는 모델이나 묶음 이름 */
  scope?: string;
  /** 모델별 한도와 구분되는 전체 한도 */
  all?: boolean;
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
