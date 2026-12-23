# Ryutility 호스팅 검토: GitHub Pages → Cloudflare

_작성: 2026-12-22 · 고침: 2026-12-23 (GitHub 플랜 확인 반영) · 검토만 했고, 이전·DNS·저장소 공개 설정은 바꾸지 않았습니다._

## 결론

**지금은 옮기지 않아도 됩니다. 비공개가 꼭 필요하면, ryu.clinic 이전으로 절차를 한 번 검증한 뒤 같은 방법으로 옮깁니다.**

- 계정이 **GitHub Free**라서(2026-12-23 확인) 비공개로 하려면 GitHub Pages를 떠나야 합니다. 공개로 두면 지금 그대로 아무것도 바꿀 필요가 없습니다.
- 이 저장소는 일부러 공개용으로 짜여 있습니다: 코드 MIT, 글 CC BY-NC 4.0, `TRADEMARKS.md`, `CONTRIBUTING.md`, `SECURITY.md`. 비공개로 바꾸면 이 설정의 의미가 대부분 사라집니다. 비공개로 가려는 이유(숨길 내부 문서가 있는지)를 먼저 정하는 게 맞습니다.
- "Astro·Tailwind 같은 모던 스택에서 장점이 크다"는 말은 이 사이트에는 아직 해당하지 않습니다. 지금은 Jekyll이고, Astro 이전은 검토만 끝난 상태입니다(`docs/astro-migration/REVIEW.md`). Astro로 가더라도 GitHub Pages + Actions로 잘 돌아갑니다(ryu.clinic이 그렇게 운영 중).
- Cloudflare로 옮겨서 실제로 얻는 것: 저장소 비공개, PR 미리보기 주소, 진짜 301 이동(`_redirects`), 캐시·보안 헤더(`_headers`). 무료입니다.
- 옮긴다면 **호스팅 이전과 Astro 이전은 따로** 합니다. 한 번에 하나만 바꿔야 문제가 생겼을 때 원인을 압니다. 호스팅을 먼저(출력 그대로), Astro는 그 뒤.
- AdSense 심사가 진행 중이라면 결과 뒤로 미룹니다. 도메인과 `ads.txt`가 그대로라 영향은 없어야 하지만(추정), 저장소에서 심사 상태를 확인할 수 없습니다.

## 1. 지금 상태 (저장소 기준)

| 항목 | 지금 |
| --- | --- |
| 생성기 | Jekyll (`github-pages` gem, `Gemfile`·`Gemfile.lock` 커밋됨), 플러그인 `jekyll-sitemap` |
| 배포 | `master` push → `.github/workflows/jekyll-gh-pages.yml` → GitHub Pages (2026-12-19부터 Actions) |
| 도메인 | `CNAME` = ryutility.com |
| 이동 | `running-pace-calculator.html` 하나 (meta refresh + canonical + noindex → `/pace/`) |
| 분석·광고 | GA4 (`assets/js/site.js`, 쿠키 동의 뒤 로드), AdSense 계정 메타 + `ads.txt` |
| 기타 | `404.html`, `robots.txt`, 한국어 페이지 `/ko/` |

이 세션은 사이트와 DNS 조회 주소에 접속할 수 없었고 GitHub Pages 설정 API도 막혀 있어, **현재 DNS가 어디서 관리되는지, DNSSEC·CAA 레코드가 있는지는 확인하지 못했습니다.**

## 2. GitHub Pages에서 저장소를 비공개로 할 수 있나

- GitHub Free: Pages는 **공개 저장소에서만** 됩니다.
- GitHub Pro·Team·Enterprise: 비공개 저장소에서도 Pages가 됩니다. 사이트는 계속 누구나 볼 수 있습니다.
- **2026-12-23 확인: 계정은 GitHub Free입니다.** 그래서 비공개로 하려면 Cloudflare로 옮기거나 Pro 구독을 새로 시작해야 합니다. 공개로 두면 둘 다 필요 없습니다.
- 무료 플랜에서 저장소를 비공개로 바꾸면 Pages 사이트가 내려갑니다. **비공개 전환은 항상 맨 마지막**입니다.

## 3. Cloudflare 무료 한도 (2026-12 문서 기준)

| 항목 | Workers + Static Assets | Pages |
| --- | --- | --- |
| 정적 파일 요청 | 무료·무제한 | 무료·무제한 |
| 빌드 | Workers Builds 월 3,000분, 동시 1개, 20분 제한 | 월 500회, 동시 1개, 20분 제한 |
| 파일 | 이 사이트 규모(저장소 파일 약 100개)에 충분 | 사이트당 20,000개, 파일당 25 MiB |
| `_redirects` / `_headers` | 지원 | 지원 (정적 2,000 + 동적 100 / 규칙 100개) |
| 루트 도메인 연결 | Cloudflare 네임서버 필수 | Cloudflare 네임서버 필수 |

옮긴다면 기본안은 **Workers + Static Assets**입니다. Cloudflare의 GitHub Pages 이전 안내가 Workers 기준이고, Jekyll 사이트 예시도 들어 있습니다.

## 4. 빌드와 미리보기

- Cloudflare GitHub 앱 연결, 빌드 명령 `bundle exec jekyll build`, 출력 `_site`. `Gemfile.lock`이 이미 커밋되어 있어 Cloudflare 안내의 준비 조건을 충족합니다. 빌드 환경의 Ruby 버전이 `github-pages` gem과 맞는지 첫 빌드에서 확인합니다(맞지 않으면 환경 변수로 버전 지정).
- 저장소에 `wrangler.jsonc` 추가: `assets.directory: "./_site"`, `not_found_handling: "404-page"`.
- JS 테스트(`tests/*.test.js`)는 지금 CI에 없습니다. 옮길 때 PR 검사 워크플로를 하나 두면 좋지만 이 검토 범위 밖입니다.
- PR마다 미리보기 주소가 생깁니다. 기본 `*.workers.dev` 주소에는 `X-Robots-Tag: noindex`를 붙이거나 주소를 꺼서 검색 중복을 막습니다(모든 페이지에 canonical은 이미 있음).

## 5. 이동·헤더·SEO

- 1단계는 출력 그대로: `running-pace-calculator.html` 이동 페이지도 그대로 둡니다.
- Cloudflare 정적 호스팅은 기본 설정에서 `.html`로 끝나는 주소를 확장자 없는 주소로 한 번 더 보내는 것으로 알고 있습니다(예: `/running-pace-calculator.html` → `/running-pace-calculator`, 이 세션에서 실제로 확인하지는 않음). 결과는 같은 페이지지만 단계가 하나 늘어나므로, 전환 전에 확인하고 필요하면 `_redirects`에 `/running-pace-calculator.html /pace/ 301`을 바로 넣습니다.
- `ads.txt`, `robots.txt`, `sitemap.xml`이 루트에서 그대로 응답해야 합니다. AdSense는 `ads.txt`가 바뀌지 않으면 다시 볼 이유가 없을 것으로 봅니다(추정).
- Search Console: 도메인·주소가 같으므로 주소 변경 신고는 필요 없음. 도메인 속성을 DNS TXT로 인증했다면 그 레코드를 꼭 옮김.

## 6. 도메인·DNS 전환 절차

ryu.clinic 검토 문서와 같은 순서입니다.

1. 현재 DNS 레코드 전부 기록 (A/AAAA/CNAME/MX/TXT/CAA, 인증 TXT, 이 도메인에 메일이 있다면 MX·SPF·DKIM·DMARC)
2. Cloudflare에 zone 추가, 자동으로 읽어 온 레코드를 1번과 대조, 웹 레코드는 처음엔 DNS only
3. DNSSEC가 켜져 있으면 네임서버 변경 전에 끔
4. 네임서버를 Cloudflare로 변경 (이때도 사이트는 GitHub Pages가 냄)
5. Worker 배포 후 workers.dev 주소로 점검: 사이트맵 주소 전부 200, `/ko/` 페이지, 계산기 동작, 쿠키 배너 뒤 GA4 로드, `ads.txt`, 404 상태
6. 커스텀 도메인(ryutility.com, www) 연결. CAA가 있으면 Cloudflare 인증서 발급 허용 확인
7. 1~2주 안정 기간 (GA4 트래픽, Search Console 오류)
8. GitHub Pages 커스텀 도메인 제거, `CNAME`·`jekyll-gh-pages.yml` 정리, 그다음 저장소 비공개
9. 필요하면 DNSSEC 다시 켬

## 7. 분석

- GA4는 페이지 코드에 있어 그대로 동작합니다.
- Cloudflare Web Analytics(무료, 쿠키 없음)는 선택. 쿠키 배너 정책과 충돌하지 않지만, 두 숫자가 다르게 나오는 건 정상입니다.

## 8. 되돌리기

- 비공개 전환 전: Cloudflare DNS에서 커스텀 도메인을 떼고 GitHub Pages 레코드를 다시 넣으면 몇 분 안에 원래대로. 그래서 `jekyll-gh-pages.yml`을 안정될 때까지 남겨 둡니다.
- 네임서버 되돌리기: 등록기관에서 예전 네임서버로(1번 기록 필요).
- 비공개 전환 뒤: GitHub Pages로 돌아가려면 다시 공개하거나 Pro 필요.

## 9. 정할 것

1. 비공개가 필요한 이유가 있는지 (공개 라이선스 설정을 유지할지)
2. ~~GitHub 플랜~~ 끝: Free (2026-12-23). 비공개라면 Cloudflare 이전이 필요
3. AdSense 심사 상태
4. 위가 정해지면 ryu.clinic 이전 뒤에 같은 절차로

## 출처

- GitHub Pages 플랜: https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages
- Cloudflare Pages 한도: https://developers.cloudflare.com/pages/platform/limits/
- Pages 커스텀 도메인: https://developers.cloudflare.com/pages/configuration/custom-domains/
- Pages 미리보기 noindex: https://developers.cloudflare.com/pages/configuration/preview-deployments/
- GitHub Pages → Workers 이전 안내(Jekyll 포함): https://developers.cloudflare.com/workers/static-assets/migration-guides/github-pages-to-workers/
- Pages → Workers 비교: https://developers.cloudflare.com/workers/static-assets/migrate-from-pages/
- Static Assets 요금: https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/
- Workers Builds 한도: https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/
