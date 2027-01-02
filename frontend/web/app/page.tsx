"use client";

import { useEffect, useState } from "react";

type Result = { ok: boolean; time: string; duration: number };
const clock = new Intl.DateTimeFormat("en-GB", { timeStyle: "medium", timeZone: "Asia/Bangkok" });

export default function StatusPage() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const started = performance.now();
    async function probe() {
      let ok = false;
      try {
        const response = await fetch("/api/health", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });
        ok = response.status === 200 && (await response.json()).ok === true;
      } catch {
        // Network failures and upstream failures share one public message.
      }
      if (!controller.signal.aborted) {
        setResult({ ok, time: clock.format(new Date()), duration: Math.round(performance.now() - started) });
      }
    }
    void probe();
    return () => controller.abort();
  }, [attempt]);

  const state = result === null ? "loading" : result.ok ? "online" : "offline";
  const heading = { loading: "กำลังตรวจสอบ", online: "API พร้อมใช้งาน", offline: "ติดต่อ API ไม่ได้" };
  return (
    <main data-state={state}>
      <header><strong>fab.</strong><span>API STATUS</span></header>
      <section aria-label="สถานะการเชื่อมต่อ">
        <div role="status" aria-live="polite" aria-atomic="true">
          <svg width="60" height="60" viewBox="0 0 60 60" fill="none" aria-hidden="true">
            <circle cx="30" cy="30" r="28" stroke="currentColor" strokeWidth="3" />
            <path d={state === "online" ? "M17 30l9 9 17-18" : state === "offline" ?
              "M21 21l18 18m0-18L21 39" : "M18 30h24"}
              stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h1>{heading[state]}</h1>
          <p>{state === "offline" ? "ตรวจสอบว่า API เริ่มทำงานแล้ว จากนั้นลองอีกครั้ง" :
            "ตรวจเฉพาะการตอบกลับของ API ไม่รวมฐานข้อมูลและบริการภายนอก"}</p>
          <dl>
            <div><dt>ตรวจล่าสุด (เวลาไทย)</dt><dd>{result?.time ?? "—"}</dd></div>
            <div><dt>เวลาที่ใช้ตรวจ</dt><dd>{result ? result.duration + " ms" : "—"}</dd></div>
          </dl>
        </div>
        <button disabled={!result} onClick={() => { setResult(null); setAttempt(attempt + 1); }}>
          <span aria-hidden="true">↻</span> {result ? "ตรวจอีกครั้ง" : "กำลังตรวจสอบ…"}
        </button>
      </section>
    </main>
  );
}
