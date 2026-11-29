// ユニーク訪問者数を数えるための、ブラウザ単位のランダムな匿名ID。
// 個人を特定する情報とは結び付けず、日次レポートの集計にだけ使う。
// ブラウザのデータ（localStorage）を消せば削除される（プライバシーポリシーの「3. アクセスログとレート制限」）。
export const VISITOR_ID_KEY = "oa_visitor_id";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isVisitorId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

// 保存済みの ID を返し、無ければ作って保存する。localStorage が使えないときは null。
export function getOrCreateVisitorId(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const stored = window.localStorage.getItem(VISITOR_ID_KEY);
    if (isVisitorId(stored)) {
      return stored;
    }

    const visitorId = generateUuid();
    window.localStorage.setItem(VISITOR_ID_KEY, visitorId);
    return visitorId;
  } catch {
    return null;
  }
}

function generateUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  // crypto.randomUUID は安全なコンテキスト（HTTPS）や新しめのブラウザでしか使えないため、
  // 使えない環境では乱数から UUID v4 の形に組み立てる。
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let index = 0; index < bytes.length; index += 1) {
      bytes[index] = Math.floor(Math.random() * 256);
    }
  }

  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
