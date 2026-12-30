// 한 장짜리 국문 요약 이력서(A4 1쪽)를 만든다. 내용은 사이트와 같은 원본(cv.yml·publications.yml·projects.yml)에서 읽는다.
// 쓰는 법 : node scripts/make-onepage.mjs <출력 PDF 경로>
// 1쪽을 넘으면 실패시킨다. 메타정보(작성자 user, 도구 이름 제거)는 이 스크립트 뒤에 따로 정리한다.
import fs from 'node:fs';
import path from 'node:path';
import * as yaml from 'js-yaml';
import puppeteer from 'puppeteer-core';

const OUT = process.argv[2];
if (!OUT) throw new Error('출력 PDF 경로를 주세요');
const D = (f) => yaml.load(fs.readFileSync(path.resolve('src/data', f), 'utf-8'));
const cv = D('cv.yml');
const ko = cv.ko;
const pubsRaw = D('publications.yml');
const pubs = Array.isArray(pubsRaw) ? pubsRaw : Object.values(pubsRaw).find(Array.isArray);
const projs = D('projects.yml');
const UPDATED = cv.updated.replaceAll('-', '.');
// 사진은 사이트 이력서 PDF와 같은 것을 쓴다.
const PHOTO = 'data:image/jpeg;base64,' + fs.readFileSync(path.resolve('public/images/profile.jpg')).toString('base64');

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const count = (t) => pubs.filter((p) => p.type === t).length;
const stats = { total: pubs.length, journal: count('journal'), conference: count('conference'), misc: count('misc') };

const selected = ko.selectedPubs.map((id) => pubs.find((p) => p.id === id)).filter(Boolean);
const pubLine = (p) => {
  const vol = [p.volume && `vol. ${p.volume}`, p.issue && `no. ${p.issue}`, p.pages].filter(Boolean).join(', ');
  return `<li><span class="yr">${p.year}</span><div><b>${esc(p.title)}</b><br><span class="mute">${esc(p.authors)} · <i>${esc(p.venue)}</i>${vol ? ', ' + esc(vol) : ''}</span></div></li>`;
};
// 최근 학생 공동 학술대회 발표(최근 연도) : 사이트 「전체 논문」의 학술대회 중 가장 최근 해만
const confYear = Math.max(...pubs.filter((p) => p.type === 'conference').map((p) => +p.year));
const recentConf = pubs.filter((p) => p.type === 'conference' && +p.year === confYear).slice(0, 2);

const ongoing = projs.filter((p) => p.status === 'ongoing');
const closed = projs.filter((p) => p.status !== 'ongoing');

// 진행 중 과제가 없으면 최근 과제 3건의 이름을 보인다.
const shownProjects = ongoing.length ? ongoing : closed.slice(0, 3);

const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>신지호 이력서 요약</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;700&display=swap');
@page { size: A4; margin: 12mm 13mm 11mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Noto Sans KR', sans-serif; font-size: 8.4pt; line-height: 1.42; color: #1d1b20; }
.accent { color: #4a3fa0; }
header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 1.6pt solid #4a3fa0; padding-bottom: 5pt; }
.who { display: flex; align-items: flex-end; gap: 9pt; }
.photo { width: 17mm; height: 21mm; object-fit: cover; object-position: 50% 15%; border-radius: 1.5mm; display: block; }
h1 { margin: 0; font-size: 19pt; letter-spacing: 2pt; font-weight: 700; }
h1 small { font-size: 10pt; letter-spacing: 0; font-weight: 500; color: #555; margin-left: 6pt; }
.role { font-size: 9.2pt; margin-top: 2pt; }
.contact { text-align: right; font-size: 8pt; color: #333; line-height: 1.55; }
.intro { margin: 6pt 0 2pt; font-size: 8.8pt; }
h2 { font-size: 9.6pt; margin: 9pt 0 3pt; padding-bottom: 1.5pt; border-bottom: 0.6pt solid #c9c4e3; color: #4a3fa0; font-weight: 700; }
h2 .n { font-weight: 400; color: #666; font-size: 8pt; margin-left: 4pt; }
.grid { display: grid; grid-template-columns: 1fr 1fr; column-gap: 14pt; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: grid; grid-template-columns: 52pt 1fr; column-gap: 6pt; margin: 1.6pt 0; }
li.pub { grid-template-columns: 26pt 1fr; }
.yr { color: #555; font-variant-numeric: tabular-nums; }
.mute { color: #555; }
.small { font-size: 7.8pt; color: #444; margin-top: 2pt; }
.bul li { display: block; padding-left: 8pt; text-indent: -8pt; }
.bul li::before { content: '· '; }
footer { position: fixed; bottom: -6mm; left: 0; right: 0; display: flex; justify-content: space-between; font-size: 7pt; color: #777; }
</style></head><body>
<header>
  <div class="who"><img class="photo" src="${PHOTO}" alt=""><div><h1>${esc(ko.name)}<small>${esc(ko.nameAlt)}</small></h1>
  <div class="role">${esc(ko.role)} · 공학박사(정보보호) &nbsp;|&nbsp; ${esc(ko.affil)}</div></div></div>
  <div class="contact">연구실 D322호 · 042-829-7643<br>suchme@gmail.com · j1h0.github.io</div>
</header>
<div class="intro"><span class="mute">${ko.keywords.map(esc).join(' · ')}</span></div>

<div class="grid">
<div>
  <h2>학력</h2>
  <ul>${ko.edu.map((e) => `<li><span class="yr">${esc(e.date)}</span><span><b>${esc(e.deg)}</b> ${esc(e.school)}</span></li>`).join('')}</ul>
  <h2>경력</h2>
  <ul>${ko.career.map((c) => `<li><span class="yr">${esc(c.period)}</span><span><b>${esc(c.org)}</b><br><span class="mute">${esc(c.role)}</span></span></li>`).join('')}</ul>
  <div class="small">${esc(ko.careerSub)}</div>
  <h2>대외활동</h2><ul class="bul">${ko.activities.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
  <h2>자격</h2><ul class="bul">${ko.certs.map((a) => `<li>${esc(typeof a === 'string' ? a : a.title || JSON.stringify(a))}</li>`).join('')}</ul>
</div>
<div>
  <h2>연구 분야</h2>
  <ul class="bul">${ko.research.map((r) => `<li><b>${esc(r.title)}</b> <span class="mute">${esc(r.desc)}</span></li>`).join('')}</ul>
  <h2>연구과제<span class="n">${ongoing.length ? `진행 ${ongoing.length} · 종료 ${closed.length}` : `${closed.length}건`}</span></h2>
  <ul>${shownProjects.map((p) => `<li><span class="yr">${esc(p.period)}</span><span>${esc(p.title)} <span class="mute">(${esc(p.role)})</span></span></li>`).join('')}</ul>
  <div class="small">${ongoing.length ? `종료 과제 ${closed.length}건` : `이전 과제 ${closed.length - shownProjects.length}건`} · ${esc(ko.projRnd)}</div>
  <h2>국제개발협력<span class="n">${ko.intl.length}건 · ${esc(ko.intlPeriod)} · ${esc(ko.intlFunders)}</span></h2>
  <ul>${ko.intl.slice(0, 2).map((i) => `<li><span class="yr">${esc(i.year)}</span><span>${esc(i.title)} <span class="mute">(${esc(i.role)})</span></span></li>`).join('')}</ul>
  <div class="small">대상국 : ${ko.intlCountries.map(esc).join(', ')} · 역할 : ${esc(ko.intlRoles)}</div>
</div>
</div>

<h2>논문<span class="n">전체 ${stats.total}편 · 학술지 ${stats.journal} · 학술대회 ${stats.conference} · 기타 ${stats.misc}</span></h2>
<div class="small" style="margin:0 0 2pt">대표 논문</div>
<ul>${selected.map((p) => pubLine(p).replace('<li>', '<li class="pub">')).join('')}</ul>
<div class="small" style="margin:3pt 0 1pt">최근 학술대회 발표(${confYear}, 지도학생 공동, 학술대회 ${stats.conference}편 중)</div>
<ul class="bul">${recentConf.map((p) => `<li>${esc(p.title)} <span class="mute">· ${esc(p.authors)} · ${esc(p.venue)}</span></li>`).join('')}</ul>

</body></html>`;

const exe = (() => {
  const dir = path.join(process.env.HOME, '.cache/puppeteer/chrome');
  for (const v of fs.readdirSync(dir).sort().reverse()) {
    const c = path.join(dir, v, 'chrome-mac-arm64', 'Google Chrome for Testing.app', 'Contents', 'MacOS', 'Google Chrome for Testing');
    if (fs.existsSync(c)) return c;
  }
})();
const browser = await puppeteer.launch({ executablePath: exe, args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setContent(html, { waitUntil: 'networkidle0' });
await page.evaluateHandle('document.fonts.ready');
await page.pdf({ path: OUT, format: 'A4', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: true,
  headerTemplate: '<span></span>',
  footerTemplate: `<div style="width:100%;font-size:6.5pt;color:#777;font-family:-apple-system,'Apple SD Gothic Neo',sans-serif;display:flex;justify-content:space-between;padding:0 13mm"><span>신지호 이력서(요약) · 전체 이력은 j1h0.github.io</span><span>${UPDATED} 기준</span></div>` });
const pages = (fs.readFileSync(OUT, 'latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
if (pages !== 1) throw new Error(`[make-onepage] ${pages}쪽 : 1쪽을 넘음`);
await browser.close();
console.log('[make-onepage] 저장 :', OUT);
