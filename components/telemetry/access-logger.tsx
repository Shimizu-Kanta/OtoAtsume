"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

import { isInternalViewer, syncInternalFlag } from "@/lib/telemetry/internal-viewer";
import { getOrCreateVisitorId } from "@/lib/telemetry/visitor-id";

// JS を実行するヘッドレスブラウザ系のボットは、ページを開いた直後に記録を送って去っていく。
// ページ表示の直後には送らず、人らしい反応（最初の操作か、表示状態での合計10秒の滞在）が
// あった時点で、そのページの分を1回だけ送る。
// 一度確認できたタブでは、以降の遷移は即座に送る（確認済みフラグはタブ単位で持つ）。
// 数秒で離脱して操作もしない人は数えられないため、この数字は「ボットを除いたおおよその PV」として扱う。
const HUMAN_CONFIRMED_KEY = "oa_human_confirmed";
const VISIBLE_DWELL_MS = 10_000;
const INTERACTION_EVENTS = ["scroll", "pointerdown", "keydown", "touchstart"] as const;

// sessionStorage が使えない環境でも、同じタブ内のクライアント遷移では確認済みを引き継ぐ。
let humanConfirmed = false;

function isHumanConfirmed() {
  if (humanConfirmed) {
    return true;
  }

  try {
    humanConfirmed = window.sessionStorage.getItem(HUMAN_CONFIRMED_KEY) === "1";
  } catch {
    // sessionStorage が使えない環境ではモジュール内の変数だけで判定する。
  }

  return humanConfirmed;
}

function markHumanConfirmed() {
  humanConfirmed = true;

  try {
    window.sessionStorage.setItem(HUMAN_CONFIRMED_KEY, "1");
  } catch {
    // sessionStorage が使えない環境ではモジュール内の変数だけで判定する。
  }
}

function sendAccessLog(path: string) {
  // 匿名IDは実際に記録を送るときにだけ作る（ボットや内部閲覧者のブラウザには保存しない）。
  const visitorId = getOrCreateVisitorId();

  // 送信済みの記録は遷移やアンマウントで中断しない。
  // リンクを押した操作(pointerdown)で送った直後に遷移しても、その記録を失わないようにするため。
  fetch("/api/telemetry/access", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ path, visitorId }),
    keepalive: true
  }).catch(() => {
    // アクセスログの失敗はユーザー体験に影響させない
  });
}

export function AccessLogger() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) {
      return;
    }

    syncInternalFlag();

    if (isInternalViewer() || navigator.webdriver === true) {
      return;
    }

    // このページの分の待機（イベントリスナー・タイマー）をまとめて片付けるためのもの。
    // 送る前に遷移・アンマウントしたら、このページの分は送らずに捨てる。
    const controller = new AbortController();
    let dwellTimer: number | undefined;
    let visibleSince: number | null = null;
    let visibleMs = 0;

    const stopWaiting = () => {
      controller.abort();
      window.clearTimeout(dwellTimer);
    };

    const send = () => {
      if (controller.signal.aborted) {
        return;
      }

      stopWaiting();
      markHumanConfirmed();
      sendAccessLog(pathname);
    };

    if (isHumanConfirmed()) {
      // 同じタスク内で片付けられたら送らない（開発時の StrictMode で effect が2回走っても1回だけ送る）。
      dwellTimer = window.setTimeout(send, 0);
      return stopWaiting;
    }

    for (const type of INTERACTION_EVENTS) {
      window.addEventListener(type, send, {
        passive: true,
        once: true,
        signal: controller.signal
      });
    }

    // 表示状態の間だけ滞在時間を数え、タブが裏に回ったら止める。
    const startCounting = () => {
      if (visibleSince !== null) {
        return;
      }

      visibleSince = performance.now();
      dwellTimer = window.setTimeout(send, Math.max(0, VISIBLE_DWELL_MS - visibleMs));
    };

    const stopCounting = () => {
      if (visibleSince === null) {
        return;
      }

      visibleMs += performance.now() - visibleSince;
      visibleSince = null;
      window.clearTimeout(dwellTimer);
    };

    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.visibilityState === "visible") {
          startCounting();
        } else {
          stopCounting();
        }
      },
      { signal: controller.signal }
    );

    if (document.visibilityState === "visible") {
      startCounting();
    }

    return stopWaiting;
  }, [pathname]);

  return null;
}
