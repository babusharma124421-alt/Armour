// Lightweight API client. In the browser we call same-origin /api/* which
// Next.js rewrites to the FastAPI backend (see next.config.js).
export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL && typeof window !== "undefined"
    ? process.env.NEXT_PUBLIC_API_URL.replace(/\/$/, "")
    : "";

export class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(options.headers || {}),
    },
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }

  if (!res.ok) {
    const detail =
      (data && (data.detail || data.message)) ||
      `Request failed (${res.status})`;
    throw new ApiError(res.status, typeof detail === "string" ? detail : JSON.stringify(detail));
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: any) =>
    request<T>(path, {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body || {}),
    }),
  upload: <T>(path: string, form: FormData) =>
    request<T>(path, { method: "POST", body: form }),
};

// ---- Typed endpoints ----------------------------------------------------

export interface VoiceResult {
  voice_authenticity_score: number;
  confidence: number;
  classification: "HUMAN" | "SYNTHETIC";
  raw_logits: { human: number; synthetic: number };
  model_name: string;
  mode?: string;
  model_note?: string;
  processing_time_ms: number;
  duration_seconds?: number;
}

export interface ScriptResult {
  transcript: string;
  language_detected: string;
  matched_keywords: { keyword: string; category: string; count: number }[];
  threat_categories: string[];
  scam_intent_score: number;
  asr_mode?: string;
  asr_note?: string;
  processing_time_ms: number;
}

export interface BehaviorResult {
  behavior_score: number;
  behavior_categories: Record<
    string,
    { score: number; matches: number; examples: string[] }
  >;
  risk_factors: string[];
}

export interface CallerResult {
  phone_number: string;
  normalized_number: string;
  is_in_database: boolean;
  report_count: number;
  caller_risk_score: number;
  risk_level: "HIGH" | "MEDIUM" | "LOW" | "UNKNOWN";
  reports_summary?: { total_reports: number; report_types: Record<string, number> };
  latest_reports?: {
    timestamp: string;
    report_type: string;
    user_location?: string;
    description?: string;
    verified: boolean;
  }[];
  community_feedback: string;
  recommendation: string;
}

export interface RiskResult {
  final_fraud_risk_score: number;
  risk_level: "GREEN" | "YELLOW" | "RED";
  risk_level_emoji: string;
  reasoning: string[];
  recommendations: string[];
  scores_breakdown: Record<
    string,
    { score: number; weight: number; weighted: number }
  >;
}

export interface FullResult {
  analysis_id: string;
  voice: VoiceResult;
  script: ScriptResult;
  behavior: BehaviorResult;
  caller: CallerResult | null;
  risk: RiskResult;
  processing_time_ms: number;
}
