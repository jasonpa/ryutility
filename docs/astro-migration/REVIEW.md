# Astro + Tailwind 이전 검토

_작성: 2026-12-19 · 상태: 검토만 (이전 작업은 시작하지 않음)_

ryu.clinic(PR #15)과 komaa.org처럼 이 저장소도 Astro + Tailwind로 옮기는 것이 득인지 본 기록입니다.

## 결론

**부분 이전을 권합니다: Astro로는 옮기되 Tailwind는 넣지 않고, 급하지 않게 두 단계로.**

1. **1단계, 1:1 이전**: 화면·주소·메타·구조화 데이터·sitemap이 지금과 같게 Jekyll → Astro로만 바꿉니다. `site.css`, `calc.js`, `site.js`는 같은 주소에 그대로 둡니다.
2. **2단계, 영어/한국어 도구 페이지 통합**: 이전의 진짜 이득은 여기서 나옵니다. 도구 하나씩 별도 PR로.

Tailwind를 빼는 이유: 지금 CSS(`site.css` 426줄 + 페이지별 `<style>`)는 다크 테마 변수, 인쇄 스타일, 임베드 모드까지 이미 정리돼 있고, ryu.clinic도 결국 기존 CSS를 그대로 두고 Tailwind는 거의 쓰지 않는 구조로 갔습니다(ryu.clinic `docs/astro-migration/DECISIONS.md` A-005). 여기서 Tailwind로 다시 쓰면 화면이 바뀔 위험만 있고 사용자에게 돌아오는 것이 없습니다. 새 화면을 만들 때 쓰고 싶으면 그때 preflight 없이 넣으면 됩니다.

시기: 광고 코드가 아직 페이지에 없고(`ads.txt`와 `google-adsense-account` 메타만 있음) AdSense 승인 여부를 저장소에서 확인하지 못했습니다. 1단계는 출력이 같으면 심사에 영향이 없어야 하지만, 심사 중이라면 결과가 나온 뒤 하는 편이 안전합니다.

## 지금 상태 (2026-12-19 기준, `master` 3284c15)

| 항목 | 내용 |
|---|---|
| 생성기 | Jekyll 3.10.0 (`github-pages` gem 232), 플러그인 `jekyll-sitemap` 하나 |
| 배포 | GitHub Pages **브랜치 빌드** ("pages build and deployment"), `.github/workflows` 없음 |
| 주소 | sitemap 40개 + 이동 페이지 1개(`/running-pace-calculator.html` → `/pace/`) + `/404.html` |
| 구성 | 도구 8개 × 영어·한국어 = 16쪽, 영어 가이드 11편(컬렉션), 한국어 가이드 4편(HTML), 소개·연락·약관·개인정보 등 |
| 도구 동작 | 전부 브라우저 안. `assets/js/calc.js`(379줄, 전역 함수 + `module.exports`), 각 페이지 인라인 `<script>`, 저장은 `localStorage`, 공유는 URL 파라미터, `?embed=1` 임베드 모드 |
| 테스트 | `tests/*.test.js` 10개, 의존성 없는 Node. 지금 전부 통과 |
| SEO | canonical, OG/Twitter, hreflang(손으로 적은 목록), JSON-LD(Article 11, FAQPage 7, SoftwareApplication 8, ItemList 1, WebSite 1), sitemap `lastmod`(front matter `last_modified_at`) |
| 광고·분석 | GA4(`site.js`, 쿠키 동의 뒤에만 로드), AdSense는 계정 메타와 `ads.txt`만 |
| 빌드 결과 | HTML 42개, 1.1MB, 빌드 약 2초 |

## 이전하면 얻는 것

1. **세 사이트가 같은 구조.** ryu.clinic, komaa.org와 명령(`npm run build`), 배포 워크플로, 문서 위치가 같아집니다. 여러 에이전트를 병행할 때 맥락 설명이 줄어듭니다.
2. **영어/한국어 중복 정리(2단계).** 도구 8개의 영어·한국어 페이지 스크립트가 약 85% 같습니다(예: `/run/` 349줄 vs `/ko/run/` 325줄, 다른 줄 70개). 둘을 합치면 약 1,700줄이 중복입니다. 기능을 고칠 때마다 두 곳을 손대야 하고, 로드맵 문서에도 매번 `run/index.html & ko/run/index.html`처럼 짝으로 적혀 있습니다. Astro 컴포넌트 + 언어별 문구 데이터로 한 곳만 고치게 할 수 있습니다.
3. **SEO 배관을 데이터에서 자동 생성.** 지금 hreflang은 `head-meta.html`에 주소를 손으로 나열합니다. 실제로 빠진 곳이 있습니다(아래 "지금 고칠 수 있는 것"). Astro에서는 경로 쌍에서 자동으로 만들 수 있습니다.
4. **툴체인 정리.** 테스트가 이미 Node라서 Ruby/Bundler가 빠지면 도구가 하나로 줄어듭니다. `CLAUDE.md`에 적힌 로케일 SCSS 오류 같은 Jekyll 쪽 문제도 사라집니다.
5. **자산 캐시.** 지금은 `?v={{ site.time }}`이라 배포할 때마다 모든 페이지의 CSS/JS 캐시가 깨집니다. 내용이 바뀐 파일만 새로 받게 할 수 있습니다(1단계에서는 주소를 그대로 두므로 2단계 이후).

성능 이득은 작습니다. 이미 프레임워크 없는 정적 사이트입니다.

## 비용과 위험

| 위험 | 크기 | 대응 |
|---|---|---|
| Pages 배포 방식 변경 | 중 | 브랜치 빌드 → Actions로 바꿔야 합니다(Settings > Pages > Source). ryu.clinic은 이미 Actions였고, komaa.org는 Jiman이 직접 바꿨습니다. **순서 주의**: Astro 코드가 `master`에 들어갔는데 Source가 아직 브랜치 빌드면 Jekyll이 Astro 저장소를 빌드하려다 실패하거나 엉뚱한 결과를 냅니다. Source를 먼저 바꾸고 바로 병합합니다. |
| 주소·메타·구조화 데이터 변경 | 중 | 40개 주소, JSON-LD, hreflang, sitemap `lastmod`을 이전 전후로 자동 비교합니다. ryu.clinic `docs/astro-migration/tools/`의 비교 도구를 재사용합니다. |
| sitemap `lastmod` | 소 | `@astrojs/sitemap`은 페이지별 `lastmod`을 기본으로 넣지 않습니다. front matter 값을 읽는 sitemap을 직접 만듭니다. |
| 도구 동작 깨짐 | 소(1단계) / 중(2단계) | 1단계는 인라인 스크립트를 `is:inline`으로 그대로 두고 스크립트 안 Liquid 8곳(주로 `relative_url`)만 바꿉니다. `calc.js`는 `public/`에 같은 주소로, 테스트는 그대로. 2단계에서 스크립트를 모듈로 바꿀 때가 위험하므로 도구 하나씩, 테스트 + 화면 비교를 붙입니다. |
| AdSense 심사 | 소~중 | 출력이 같으면 영향이 없어야 합니다. 심사 중이면 결과 뒤로 미룹니다. |
| 작업량 | 중 | ryu.clinic보다 작습니다. 가이드 마크다운에 kramdown 전용 문법(`{:`, `{:toc}`)이 없고, Liquid는 include 몇 개와 반복문뿐입니다. |

## 이전하지 않을 때의 대안

득 2·3번은 Jekyll에서도 얻을 수 있습니다. 도구 스크립트를 `assets/js/tools/<도구>.js`로 빼고 문구를 `_data/i18n_*.yml`에서 넘기면 중복이 줄고, hreflang도 쌍 목록을 `_data`로 옮기면 됩니다. 그래서 "중복 때문에 꼭 옮겨야 한다"는 아닙니다. 옮기는 결정적 이유는 **세 사이트를 한 구조로 맞추는 것**이고, Jiman이 komaa.org 구조를 "최적의 균형"이라고 본 점을 따르면 Astro 쪽이 맞습니다.

## 지금 고칠 수 있는 것 (이전과 무관)

- **hreflang이 한쪽만 있음.** 한국어 가이드 4편과 `/ko/guides/`는 영어 짝을 가리키지만, 영어 쪽(`/guides/`, `/guides/even-vs-negative-splits/`, `/guides/riegel-formula-race-prediction/`, `/guides/treadmill-incline-pace/`, `/guides/vdot-vs-heart-rate-zones/`)에는 되돌아가는 hreflang이 없습니다. 구글은 서로 가리키지 않는 hreflang을 무시합니다. `_includes/head-meta.html`의 주소 목록에 5개를 더하면 고쳐집니다.

## 이전한다면: 대략적인 계획

ryu.clinic 이전(`docs/astro-migration/` in jasonpa/ryu.clinic)과 같은 방식입니다.

1. **기준선**: 지금 Jekyll 빌드 결과를 저장하고, 주소·`<head>`·JSON-LD·sitemap을 뽑는 비교 스크립트를 준비합니다.
2. **뼈대**: Astro 정적 출력, `trailingSlash: "always"`, `build.format: "directory"`. `CNAME`, `ads.txt`, `robots.txt`, `assets/`(css, js, favicon, og-image)를 `public/` 같은 주소로.
3. **레이아웃**: `default.html`·`guide.html`·`_includes/*` → `.astro` 컴포넌트. `head-meta`는 지금 출력과 같게(hreflang은 위 수정 포함 여부를 따로 결정).
4. **페이지**: 도구·소개 등 HTML 페이지 → `src/pages/**.astro`, 스크립트는 `is:inline` 그대로. 영어 가이드 → content collection(`/guides/:slug/`). 한국어 가이드는 HTML 그대로 페이지로.
5. **데이터**: `_data/tools.yml`, `tools_ko.yml`은 YAML 그대로 읽음(관련 도구·가이드 카드).
6. **sitemap·이동 페이지·404**: `lastmod` 포함 sitemap 직접 생성, `/running-pace-calculator.html` 같은 HTML, `/404.html`.
7. **배포**: `deploy.yml`(master push 시 배포) + `build-check.yml`(PR마다 `astro check`, 빌드, `tests/*.test.js`).
8. **비교 → 초안 PR → Jiman 확인 → Source를 Actions로 바꾸고 병합 → 실제 사이트 확인 → Search Console sitemap 재제출.**
9. **2단계(별도 PR들)**: 도구마다 하나의 컴포넌트 + 언어별 문구. 첫 PR은 가장 작은 `/pace/`로.

## 확인하지 못한 것

- AdSense 승인 여부와 심사 일정.
- Pages Source를 바꾸는 순간 지금 배포된 사이트가 그대로 유지되는지(GitHub 문서상 마지막 배포가 남는 것으로 알지만 이 저장소에서 확인하지 않음). 이 세션은 Pages 설정 API를 읽을 수 없었고, Actions 실행 이름으로 브랜치 빌드임을 확인했습니다.
