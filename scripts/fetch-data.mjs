// 빌드 전 연구실 홈페이지(dfslab.github.io) 데이터를 받아온다.
// 논문·과제 원장은 여기에만 있고, 이 사이트는 그 사본을 쓴다.
// 받기에 실패하면 CI(Actions)에서는 빌드를 멈춘다. 실패 메일이 오고, 공개 사이트는 직전 배포가 그대로 남는다.
// 로컬 빌드에서는 커밋된 사본으로 계속한다.
// 2026-11-18 : dfslab 저장소가 10-23 비공개로 바뀐 뒤 raw 주소가 404였는데, 경고만 내고 낡은 사본으로
// 빌드돼 3주 넘게 아무도 몰랐다. 그래서 받는 곳을 dfslab 공개 사이트의 /data/ 사본으로 바꾸고 실패를 드러낸다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { load as parseYaml } from 'js-yaml';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../src/data');

const SOURCES = [
  {
    name: 'publications.yml',
    url: 'https://dfslab.github.io/data/publications.yml',
  },
  {
    name: 'projects.yml',
    url: 'https://dfslab.github.io/data/projects.yml',
  },
];

async function fetchOne({ name, url }) {
  const dest = path.join(dataDir, name);
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const parsed = parseYaml(text);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      throw new Error('parsed result is not a non-empty array');
    }
    fs.writeFileSync(dest, text, 'utf-8');
    console.log(`[fetch-data] ${name}: ${parsed.length}건 갱신`);
  } catch (err) {
    if (process.env.CI) {
      throw new Error(`[fetch-data] ${name} 갱신 실패 (${err.message}). CI에서는 낡은 사본으로 배포하지 않는다.`);
    }
    console.warn(`[fetch-data] 경고: ${name} 갱신 실패 (${err.message}). 커밋된 사본으로 빌드합니다.`);
    if (!fs.existsSync(dest)) {
      throw new Error(`${name} 원격 수신 실패 + 로컬 사본도 없음. 빌드 중단.`);
    }
  }
}

for (const src of SOURCES) {
  await fetchOne(src);
}
