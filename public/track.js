/* 다온쏘잉시스템 방문자 세기 — 개인정보 없이 무작위 번호와 본 페이지만 기록 */
(function () {
  try {
    if (!/(^|\.)daonsewing\.com$/i.test(location.hostname)) return // 실제 주소에서만 셈 (미리보기 주소는 빼기)
    if (window.top !== window) return // 미리보기 틀 안에서는 세지 않음
    if (navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse/i.test(navigator.userAgent)) return
    if (/^\/(msg|preview)/i.test(location.pathname)) return
    if (localStorage.getItem("daon_admin") === "1") return // 관리자 기기는 빼기
    var U = "https://dqqubjjpasucjacloftr.supabase.co", K = "sb_publishable_C-8TtZDflHrevptsQsb5pQ_2D-WpRyk"
    var v = localStorage.getItem("daon_vid")
    if (!v) {
      v = window.crypto && crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now()
      localStorage.setItem("daon_vid", v)
    }
    var sent = {}
    window.daonTrack = function (path) {
      if (!path || sent[path]) return
      sent[path] = 1
      fetch(U + "/rest/v1/page_views", {
        method: "POST",
        keepalive: true,
        headers: { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ visitor: v, path: String(path).slice(0, 200) }),
      }).catch(function () {})
    }
    window.daonTrack(location.pathname.replace(/\/+$/, "") || "/")
    ;(window.__dq || []).forEach(window.daonTrack) // 스크립트가 늦게 실린 사이에 본 제품
  } catch (e) {}
})()
