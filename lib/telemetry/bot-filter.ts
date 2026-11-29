// ボットやスクリプトからの記録を集計から外すための User-Agent 判定。
// ボットと名乗っているもの・HTTP ライブラリの既定の UA だけを対象にする保険で、
// 普通の Chrome の UA を名乗るヘッドレスブラウザは防げない
// （そちらは components/telemetry/access-logger.tsx で人らしい反応を待って防ぐ）。
const BOT_UA_PATTERN =
  /bot|crawl|spider|slurp|headless|lighthouse|preview|python|curl|wget|httpclient|java\/|go-http|node-fetch|axios|phantomjs|puppeteer|playwright/i;

// User-Agent が無い（空を含む）か、ボットらしいパターンに当たるときに true を返す。
export function isLikelyBotUserAgent(ua: string | null): boolean {
  if (!ua || !ua.trim()) {
    return true;
  }

  return BOT_UA_PATTERN.test(ua);
}
