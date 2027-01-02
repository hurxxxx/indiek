# 배포

원격 작업 범위는 [작업 지침](../AGENTS.md)을 따른다. SSH 접속 정보는 로컬 전용 `SERVER_ACCESS.md`에 있다.

- 저장소: `https://github.com/hurxxxx/indiek.git`의 `main`
- 서버 체크아웃: `/projects/indiek` · Nginx 웹 루트: `/projects/indiek/dist`
- 설정 원본: [nginx.conf](nginx.conf) · 적용 위치: `/etc/nginx/sites-available/indiek.com`
- Matomo: `https://matomo.lumejs.com`, indiek 사이트 ID `4`. 설정은 `content/catalogue.json`의 `site.analytics`. 동의 후 운영 도메인에서만 집계하며, 이 사이트에는 IP 2바이트 마스킹·유입 URL 경로 제외를 적용한다. 다른 Matomo 사이트의 설정은 유지한다.
- 인증서: `/etc/letsencrypt/live/indiek.com/` · 갱신: `certbot.timer`, webroot `/var/www/letsencrypt`
- Google Search Console: [URL 접두어 속성 `https://indiek.com/`](https://search.google.com/search-console?resource_id=https%3A%2F%2Findiek.com%2F). 소유권 확인 태그는 `content/catalogue.json`의 `site.googleSiteVerification`에서 생성하며 확인 후에도 유지한다. 사이트맵은 `https://indiek.com/sitemap.xml`이며 빌드 시 전체 공개 페이지를 반영한다.

## 업데이트

### 외부 검토 중인 기사

검토 링크도 [기사의 정식 주소](../README.md#magazine-and-guides)를 사용한다. 공개 저장소에 올리기 전 검토본만 배포할 때는 별도 작업 사본에서 `published`와 `unlisted: true`로 빌드한다. 검수한 기사와 필요한 웹용 파일만 서버의 `qa/review-releases/<release>/site/`에 두고, 비어 있는 `dist/stories/<slug>`에서 이 경로로 연결한다. 원본 사진, 제보 메일, 조사 기록, 로컬 표지 미리보기는 배포하지 않는다. 운영 주소의 `noindex`와 본문, 공개 목록·검색·사이트맵·홍보 목록에서의 제외를 확인한다.

이 방식에서는 서버에 검토용 심볼릭 링크가 미추적 파일로 보인다. 다음 배포 전에 실제 링크 대상과 배포 기록을 대조한다. 같은 기사를 공개할 때는 확인된 링크만 해제하고 아래 절차로 같은 주소에 정식 빌드를 반영한다. 다른 기사 배포 중에는 검토 링크를 보존하고, 해당 경로를 덮어쓰거나 서버에서 전체 재빌드하지 않는다.

### 정식 배포

로컬에서 빌드·검증한 `dist/`를 소스와 함께 커밋·push한 뒤, 서버 체크아웃이 깨끗한지 확인하고 진행한다. `npm run check`는 임시 디렉터리에서 실제 빌드와 이미지 준비도 검사하므로 검증 서버에도 Python 3와 Pillow(WebP 지원)가 필요하다. Ubuntu 운영 서버는 `python3-pil` 패키지를 사용한다.

```sh
cd /projects/indiek
git status --short
git rev-parse HEAD  # 복구할 이전 커밋 기록
git pull --ff-only origin main
npm run check
```

콘텐츠 변경에는 Nginx reload가 필요 없다. 설정 변경 시 기존 파일을 백업하고 `nginx -t` 통과 후 reload한다. 다른 사이트·서비스는 유지한다. 현재 설정은 공유 서버의 TLS/HTTP2 설정을 상속하므로 다른 서버로 옮길 때 확인한다.

YouTube는 모든 페이지에서 공통 영역 `#persistent-player`를 사용한다. HTML과 `app.js`, `shared.mjs`, `directory.mjs`, `player.mjs`, `navigation.mjs`, `mobile.mjs`, `analytics.mjs`, `styles.css`는 같은 빌드로 함께 배포한다. `/artists/`를 포함한 정적 페이지 주소는 그대로 제공하며, 별도 SPA fallback이나 애플리케이션 서버는 필요 없다. YouTube IFrame API를 위해 CSP의 `script-src`에 `https://www.youtube.com`이 필요하다(`iframe_api` 및 같은 호스트의 플레이어 API 스크립트). 순차 재생을 처음 배포할 때 `nginx.conf`도 함께 적용하고 `nginx -t` 후 reload한다. `connect-src`의 self·Matomo, YouTube `frame-src`, `.mjs` MIME 설정을 유지한다.

직접 재생 UI는 아티스트 페이지와 Saved에서 동의·재생 요청을 함께 처리한다. 모바일은 모달·Expand 없이 하단 플레이어로 시작하며 `#page-content`의 스크롤과 영상을 분리하므로 HTML·스타일·이동 코드를 함께 배포한다. Saved·검색 목록은 고정 조작부 아래에서 독립 스크롤되며 가로 화면에서는 영상 옆에 배치된다. Saved 재열기·삭제 시 위치 유지와 곡 선택 시 닫힘을 확인한다. 배포 후 긴 목록의 마지막 곡·검색 결과 접근, 화면 회전·키보드·오류 안내, Play all의 첫 곡 0초 재시작·이전·다음·Auto-next, 영상 전체 화면, 동의 전 연결 차단, 새로고침 시 동의 초기화, 모바일 읽던 위치·뒤로/앞으로 가기, 재생 차단 안내를 확인한다.

성장 콘텐츠를 배포할 때 페이지별 `assets/social/*.jpg`, `promotion-catalogue.json`도 같은 빌드로 올린다. 새 가이드의 실제 공개일을 카탈로그에 기록하고 재빌드해야 홈 업데이트에 표시된다. 공유 이미지는 공개 HTTPS에서 JPEG로 응답해야 SNS API가 사용할 수 있다.

새 분석 버전은 기존 cookieless 허용을 승계하지 않고 재동의를 요청한다(거절은 유지). 새 허용 후에만 35일 first-party 쿠키·페이지뷰·재생/저장/공유·`from=threads|instagram` 유입 이벤트를 수집한다. 배포 시 허용 전 차단, 기존 선택 이전, 철회·다른 탭 철회, 실제 재생 이벤트 중복 방지, URL 쿼리 제외를 확인하고 `promotion/config.json`의 `measurementChangeDate`에 실제 전환일을 기록한다. 이전 기간과 방문자·재방문 수를 같은 기준으로 비교하지 않는다.

쿠키 배너의 문구·표시만 바꾸는 배포는 측정 방식 전환이 아니다. 기존 동의 저장 키·선택·`measurementChangeDate`를 유지하고, `Allow cookies`·`Reject`·`Details`와 푸터의 `Cookie settings`, 개인정보 안내를 함께 확인한다. 자동 발행 서버에도 같은 빌드 소스를 반영해 이후 기사 발행 때 이전 UI가 복원되지 않게 하며, 서버의 홍보 기록·예약 상태는 보존한다.

## 접속 로그

2026-10-23부터 indiek의 HTTP·HTTPS·www 요청은 `/var/log/nginx/indiek/access.log`에 JSON Lines 형식으로 기록한다. 연결 IP, 시간(서버 시간대 Asia/Seoul), 호스트·스킴·메서드·원래 요청 경로, 응답 코드·본문 크기·처리 시간·User-Agent를 남긴다. 쿼리 문자열·Referer·Cookie·Authorization은 기록하지 않는다. 이는 쿠키를 사용하지 않는 서버 로그이며 선택적 Matomo와 별개다. 공개 [개인정보 안내](https://indiek.com/privacy-and-terms/)도 같은 수집 범위를 설명한다. 활성화 전의 전체 접속은 복원할 수 없다.

주간 방문 집계는 저장소의 [traffic-report.py](../scripts/traffic-report.py)를 웹 서버에서 읽기 전용으로 실행한다. HTML과 JS/CSS를 5분 안에 함께 받은 브라우저 환경만 사람 페이지 로드로 세고, 날짜·유입 앱·시간대·상위 경로·수집기 요청의 집계만 출력한다. IP·User-Agent는 서버 밖으로 내보내지 않는다. 운영자 확인 접속이 섞이고 캐시·스크립트 차단 방문은 빠지는 추정치다.

```sh
ssh root@<web-server> 'python3 -I - --days 7' < scripts/traffic-report.py
```

설정 원본은 [nginx.conf](nginx.conf)와 [logrotate-indiek.conf](logrotate-indiek.conf)다. 전용 하위 디렉터리로 기존 `/var/log/nginx/*.log` 규칙과 겹치지 않게 한다. 기존 error log와 다른 사이트의 규칙은 유지한다. 설정을 백업한 뒤 저장소 루트에서 설치한다.

```sh
install -d -o www-data -g adm -m 0750 /var/log/nginx/indiek
install -o root -g root -m 0644 deploy/nginx.conf /etc/nginx/sites-available/indiek.com
install -o root -g root -m 0644 deploy/logrotate-indiek.conf /etc/logrotate.d/indiek
nginx -t
logrotate --debug /etc/logrotate.conf
systemctl reload nginx
chown www-data:adm /var/log/nginx/indiek/access.log
chmod 0640 /var/log/nginx/indiek/access.log
systemctl is-active logrotate.timer
systemctl is-enabled logrotate.timer
```

기존 `logrotate.timer`가 매일 실행한다(현재 자정 KST 기준, 시스템 설정상 최대 1시간 지연). 비어 있는 날도 회전하며 현재 파일과 과거 29회분을 보관하고 30일 지난 회전 파일은 제거한다. `.1`은 Nginx가 파일을 다시 여는 동안의 기록 유실을 피하기 위해 하루간 비압축으로 두고 `.2.gz`부터 gzip 압축한다. `create 0640 www-data adm`과 Nginx의 로그 reopen으로 회전 뒤에도 기록을 이어 간다. 압축 보관은 같은 서버 안에서 이루어지며 별도 서버 백업은 구성하지 않았다. 원시 로그는 Git·웹 루트·공개 문서에 복사하지 않는다.

적용 후 실제 HTTPS 요청이 기록되는지, HTTP·www 리다이렉트가 유지되는지 확인한다. 전용 규칙만 `logrotate --force /etc/logrotate.d/indiek`로 회전할 수 있으며 전체 서버 설정을 강제 회전하지 않는다. 검증 시 회전 뒤 새 파일에 기록되는지와 `gzip -t`로 압축 파일 무결성을 확인한다. 검증 요청은 `indiek-log-check/` User-Agent로 구별하며 방문 집계에서 제외한다. 집계는 정상 HTML 요청과 알려진 봇·점검 요청을 분리하며 IP·User-Agent 기반 고유 방문자는 NAT·동적 IP·브라우저 변경 때문에 추정치로 표시한다. Matomo 방문자 수와 동일한 지표로 합산하지 않는다.

## SNS 자동 게시

현재 방식(2026-10-24, 11월 전환은 2026-11-09 자동화 서버 반영): 정기 SNS는 새 공개 기사 다음으로 기존 가사 해설·곡 배경·듣기 가이드를 소개하고 관련 indiek 페이지로 연결한다. 외부 공연·발매 공지를 자동 대체재로 사용하지 않는다. [성장 계획](../docs/growth-phase-1.md) W6·W8에 따라 Threads는 활동 시간대의 하루 1건, Instagram은 주 2회 자체 해설 캐러셀로 바꾸고, Threads 답글은 아래 대화 에이전트가 맡는다. 정기 예약과 로컬의 즉시 공유는 같은 공식 API 게시기를 사용하며, 로컬에는 토큰이나 별도 게시 큐를 복제하지 않는다. 기존 게시물은 유지하고 같은 요청을 다시 전송하지 않는다.

웹 서버와 별개인 Linux 서버의 `~/projects/indiek`에서 실행한다. SSH 별칭·접속 정보는 로컬 `SERVER_ACCESS.md`에서 확인한다. Node.js 22+, Python 3/Pillow, ChatGPT로 로그인한 Codex CLI, 사용자 systemd·linger가 필요하다. 추가 API 과금 방식으로 전환하지 않는다.

```sh
cd ~/projects/indiek
node deploy/install-promotion.mjs
systemctl --user list-timers 'indiek-promotion-*' --no-pager
npm run promotion -- status
npm run promotion -- dry-run
```

한국 시간 매일 08:00 편집 소재 선정·문안 준비, 16:00 Threads, 금·일 17:00 Instagram 캐러셀, 09·13·17·21시 30분 Threads 대화 점검, 월 09:00 주간 보고. 시각은 `promotion/config.json`의 `schedule`과 `deploy/systemd/` 타이머가 같아야 하며 테스트가 대조한다. 16:00은 Threads 인사이트(2026-11-09)의 활동 집중 시간(금·일 15~18시, 토 18~21시)에서 고른 하나의 시각이다. 금·일 창의 앞쪽이라 게시물이 가장 활발한 시간에 새 글로 노출되고, 토요일 창보다 두 시간 앞선다. Instagram은 30일 조회가 0이라 매일 글자 카드를 중단하고 같은 금·일에 캐러셀을 올린다. 사용할 공개 원문·자체 제작 이미지와 검수가 없으면 해당 게시를 쉰다. 서버 시간대가 UTC여도 타이머에 `Asia/Seoul`을 지정한다. 놓친 예약은 몰아서 보내지 않으며 2시간 지난 전송은 만료한다. 웹과 별개로 타이머를 설치해야 동작한다.

`npm run promotion -- prepare`는 게시 없이 다음 예약을 준비한다. 정기 기사·페이지 소재는 Threads 슬롯만 사용한다. 미공유 공개 기사를 우선하고, 없거나 기사 문안 검수가 끝내 통과하지 못하면 공개 목록의 아티스트 소개·가이드 중 최근 28일에 공유하지 않은 페이지를 고른다. 직전 아티스트 소개 뒤에는 가능한 경우 가이드를 고르며 가사 장면·의미의 변화·공식 배경·곡 사이의 연결 중 한 가지를 짧게 전달한다. 운영 공지나 일반적인 추천 문구로 대신하지 않는다. 반려 사유를 다음 초안에 전달해 수정하고, 한 소재가 끝내 통과하지 못하면 다음 적합한 소재를 검토한다. `promotion/config.json`의 `editorial`에서 하루 최대 3개 페이지 소재·소재당 초안 포함 4개 버전을 관리한다. 날짜별 소재 목록은 `promotion/state/pages/YYYY-MM-DD-selection.json`에 고정하고 첫 소재의 초안·검수는 `YYYY-MM-DD.json`, 후속 소재는 `YYYY-MM-DD-<kind>-<id>.json`에 보존한다. 재시작으로 후보나 버전 예산을 초기화하지 않는다. 원문·자체 제작 카드의 해시와 플랫폼별 정확한 문안 검수가 모두 통과해야 해당 소재의 한 쌍만 큐에 넣으며 준비 명령은 전송하지 않는다. 계정·인증·출처 접근·모델 사용량 문제는 소재 교체로 우회하지 않고 중단한다. 전송 직전에도 페이지·카드 변경과 당일 게시를 다시 확인한다. 아티스트·곡 변경 배포 때 자동 게시 서버의 소스도 함께 갱신한다. `--local`은 로컬 공개 목록을 사용하는 점검 옵션이다.

예약 검수에는 실제 게시 날짜·시각을 명시해 준비일의 게시물과 혼동하지 않게 하고, 가이드에서 아티스트 페이지를 거쳐 연결되는 원출처도 전달한다. 이 정보가 빠졌던 초기 검수 컨텍스트(v1)만 기존 마지막 문안을 그대로 한 번 재검수할 수 있다. 초안 수를 초기화하거나 이전 반려를 지우지 않으며 `contextRechecks`에 새 판단을 별도로 보존한다. 수정된 컨텍스트의 반려는 이 경로로 반복 재검수하지 않는다.

사용자가 특정 공개 기사의 비정기 SNS 발행을 요청했을 때는 자동화 서버에서 아래 명령을 실행한다. **검수 통과 시 실제로 양쪽 계정에 게시**하며, 기사 본문을 새로 집필하는 명령은 아니다.

```sh
npm run promotion -- story-now yerin-0310
```

정기 예약과 같은 문체 지침·원격 Codex 작성·플랫폼별 독립 검수·공식 API 게시기를 사용한다. 명령에 지정한 기사만 당일 횟수 제한의 예외가 되며 타이머 시간과 다른 예약은 유지한다. 실행 전 공개 카탈로그와 로컬 원고를 맞추고 기사 중복·계정·제한 상태를 확인한다. 검수에 실제 공개 페이지의 HTTPS 응답·revision·본문을 전달하되 사실은 원 출처와 별도로 대조한다. 전송 직전에도 공개 revision·이미지와 실제 계정 중복을 재확인한다.

`promotion/state/stories/on-demand/<기사 ID>.json`에 요청·초안·탈락·최종 문안·게시 결과를 보존한다. 요청당 초안 포함 최대 2개 버전이며 양쪽 검수가 통과하기 전에는 전송하지 않는다. 재실행은 같은 요청·컨테이너·게시 ID를 이어서 확인한다. 불확실한 응답을 새 게시로 재시도하거나 상태 파일을 지워 예산을 초기화하지 않는다. 기사가 바뀌거나 2시간이 지나면 보류·만료하며 운영자가 기록을 확인한다. 일반 `publish` 타이머는 이 요청을 처리하지 않는다. 명령 실행과 실제 결과는 [홍보 기록](../docs/promotion.md)에 남긴다.

중단된 검수는 기록된 정확한 문안으로 이어간다. 생성 도중 중단돼 해당 버전에 문안이 없으면 이전 버전의 기록된 문안을 재사용하며 새 초안을 추가하지 않는다. 이전 판단·보완 근거와 재개 이력을 남기고 양쪽을 다시 검수한다. 사진 요청에는 해시가 일치하는 실제 이미지를 검수 입력에 첨부한다.

### 문안 기준과 아티스트 태그

문안은 [문체 지침](../promotion/voice.md)을 따른다. 2026-11-09 개정(D6)으로 첫 문장에 공개 페이지가 뒷받침하는 구체적 장면 하나나 글이 답하는 질문 하나를 둔다. 아티스트 공식 계정은 `promotion/artist-accounts.json`에 플랫폼별로 기록된 것만 태그한다. 항목마다 계정을 연결한 공식 출처(아티스트·레이블·소속사 사이트나 공식 채널), 확인 메모, 확인일이 필요하며 Instagram 계정이 있어도 Threads 계정은 따로 확인한다. 초안은 `[[tag:아티스트 ID]]` 표시만 쓰고 실행기가 플랫폼별 핸들을 넣거나 지운다. 게시물당 최대 2개, 다루는 아티스트만 허용하며 최종 문안의 `@` 표기가 기록된 태그와 정확히 같아야 검수·전송한다. 전송 직전 등록부에서 빠진 핸들은 보류한다. 현재 등록부는 비어 있어 태그가 붙지 않는다. Threads API 문서에는 본문 `@handle`이 실제 언급으로 연결된다는 설명이 없으므로 첫 태그 게시물에서 앱 화면의 연결 여부를 확인한다.

### Instagram 해설 캐러셀

정기 Instagram은 금·일 17:00 KST에 자체 해설 캐러셀 1건만 올린다. 슬라이드는 아티스트 대표곡의 공개 가사 해설 문단을 그대로 옮긴 1080×1350 JPEG(표지·본문·끝 장, 최대 10장)이며 아티스트 사진·앨범 아트는 쓰지 않는다. 영어 번안만 있는 곡은 가사를 옮기게 되므로 만들지 않는다. 캐러셀 링크는 그 해설 전문을 싣는 페이지다. 아티스트 페이지에 전문이 있으면 아티스트 페이지, 미리보기만 있으면 곡 페이지로 연결한다. `npm run build`가 사이트 빌드 뒤 `node scripts/promotion/carousel.mjs build`로 `dist/assets/social/carousel/`과 `dist/promotion-carousels.json`(연결 페이지·설명·슬라이드 경로·대체 텍스트·SHA-256)을 만든다. 2026-11-09 기준 20명·76장, 약 8MB다. 테스트는 커밋된 슬라이드가 현재 해설과 같은지 대조한다. 운영 사이트에 목록이 없으면 Instagram 슬롯은 기록만 남기고 쉰다.

같은 날 08:00 준비가 Instagram 기록 기준 28일 안에 올리지 않은 덱을 고른다. 하루 최대 3개 소재·소재당 4개 버전 안에서 캡션을 쓰고 Instagram 최종 문안을 독립 검수한다. 일정·후보·초안·반려는 `promotion/state/carousels/YYYY-MM-DD.json`에 남는다. 전송 직전에는 공개 페이지·슬라이드 해시와 본문 문단 일치, 태그 등록을 다시 확인한다. 게시는 공식 API의 자식 컨테이너(슬라이드별 `alt_text`) → `CAROUSEL` 부모(캡션) → `media_publish` 순서이며 캐러셀은 게시 1건으로 집계된다. 스토리 링크 스티커는 Instagram API가 지원하지 않아 자동화하지 않는다. `story-now`·`page-now`의 명시적 즉시 공유는 기존처럼 양쪽 플랫폼에 글자 카드를 쓴다.

### Threads 대화 에이전트 (W8 v1)

`engage run`이 하루 네 번 공식 Threads API로 다음을 처리한다. 원격 작성·독립 검수에는 기존 Codex 호출(`scripts/promotion/engage-*.schema.json`)을 쓴다.

- **자동 답글**: 최근 14일 indiek 게시물의 댓글과 indiek 언급에 답한다. 초안은 최대 2개이며 별도 검수를 통과한 답글만 보낸다. 72시간이 지난 댓글은 운영자에게 남긴다.
- **대화 탐색**: `promotion/config.json`의 `engage.queries`로 최근 48시간 공개 글을 검색한다. 하루 최대 10개 후보를 작성·검수해 승인 대기열에 넣으며 자동으로 보내지 않는다.
- **한도**: 자체 게시물 답글은 하루 20건, 승인된 외부 답글은 하루 5건이다. 같은 계정에는 7일에 1번만 답하며 초과분은 건너뛴다. Meta 답글 한도(24시간 1,000건)의 50%에 닿으면 중단한다.
- **링크·내용**: 링크는 질문에 공개 indiek 페이지가 직접 답할 때만 1개 붙인다. 태그·해시태그는 쓰지 않고 공개 페이지에 있는 사실만 쓴다. 최근 답글과 같은 문장도 막는다.
- **보류**: 아티스트 사생활, 팬덤 분쟁, 정치, 건강·사망, 법적 문제는 키워드 선별과 모델 판단 중 하나만 해당해도 답하지 않고 보류한다.
- **중단**: API 오류·제한, 결과가 불확실한 전송, 숨겨지거나 삭제된 indiek 답글(신고·제한 신호), 한도 초과 중 하나라도 생기면 상태를 `중지`로 바꾸고 원인을 기록한다. 재개는 원인 코드를 남기는 `engage resume CAUSE`로만 하며 불확실한 전송이 남아 있으면 거부한다.
- **시작 조건**: 처음 설치하면 `not-started` 중지 상태다. 권한이 없으면 하루 한 번 `권한 없음`만 기록하고, Threads 소개글(bio)에 `AI`가 없으면 답글을 쓰지 않는다.

필요한 Threads 권한은 아래와 같다. 2026-11-10 재발급 토큰은 답글 읽기·쓰기와 `threads_manage_insights`를 받았고 언급·검색은 없다. 대시보드 토큰 생성기는 정해진 권한 묶음만 요청하므로 언급·검색은 리디렉션 URL을 등록한 직접 OAuth 승인으로 받는다. Threads 소개란에는 `Replies are drafted with AI.`를 넣었다.

| 기능 | 권한 |
| --- | --- |
| 자기 게시물의 답글 읽기·작성 | `threads_read_replies`, `threads_manage_replies` |
| 언급 읽기 | `threads_manage_mentions` |
| 대화 검색 | `threads_keyword_search` |

언급과 검색은 앱 심사(고급 접근) 전에는 테스터 계정과 indiek 자신의 글만 돌려준다. 다른 계정 글에 답하려면 `threads_keyword_search`나 `threads_manage_mentions`도 필요하다. 권한 요청·재승인은 사용자가 승인한 뒤 진행한다. `engage check`가 `debug_token`의 실제 권한을 보여 준다. 그 호출이 거부되면 재승인 때 인증 JSON의 `threads.scopes`에 받은 권한 목록을 기록한다. 검색 결과에 다른 계정 글이 있는지(고급 접근 여부)와 bio 안내, 답글 한도도 함께 확인하며 아무것도 보내지 않는다.

상태는 `promotion/state/engage/state.json`에 있다. 다른 사람의 댓글 원문은 서버 상태에만 두며 [홍보 기록](../docs/promotion.md)의 자동 구간에는 시각·작업·대상 주소와 indiek 답글만 남긴다. 주간 보고에 답글 수·승인률·보류·중단을 요약한다. 반응·프로필 링크 클릭·팔로워 변화는 `threads_manage_insights`가 없어 미측정으로 둔다. Threads API가 지원하지 않는 계정 팔로우는 대상만 보고하고 사용자가 앱에서 처리한다.

### 로컬에서 공식 API로 요청

로컬은 SSH로 위의 공통 게시기를 호출한다. `~/.config/indiek-promotion/remote.json`에 SSH 별칭인 `host`와 서버 체크아웃의 절대 경로인 `directory`를 설정한다. 이 파일에는 접속 위치만 있고 토큰은 없다. 실제 값은 로컬 전용 `SERVER_ACCESS.md`에서 관리한다. 요청할 수 있는 명령을 제한하고 인자를 인용하므로 임의 셸 명령이나 자격 증명 전송에는 사용하지 않는다.

```sh
npm run promotion:remote -- check
npm run promotion:remote -- page-now artist baek-a --check
npm run promotion:remote -- page-now artist ARTIST_ID
npm run promotion:remote -- page-now guide GUIDE_ID
npm run promotion:remote -- story-now STORY_ID
npm run promotion:remote -- story-now STORY_ID --brief
npm run promotion:remote -- engage check            # 권한·bio·한도·검색 범위 확인, 전송 없음
npm run promotion:remote -- engage queue            # 승인 대기 답글 보기
npm run promotion:remote -- engage approve E-ID     # 검수된 답글 1건 게시
npm run promotion:remote -- engage reject E-ID tone # off-topic|tone|fact|timing|other
npm run promotion:remote -- engage pause
npm run promotion:remote -- engage resume go-live   # 원인 코드를 기록하고 재개
```

`check`는 공식 API의 계정 일치·최근 게시물 조회와 공개 카탈로그 접근만 확인한다. `page-now ... --check`는 공개 페이지·글자 카드·중복 상태를 확인하며 문안 생성·큐 등록·전송을 하지 않는다. **`--check` 없는 `page-now`와 `story-now`, `engage approve`는 실제 게시한다.** `engage run`은 원격 명령으로 허용하지 않고 서버 타이머만 실행한다. 서버에서는 같은 인자를 `npm run promotion -- ...`에 전달한다. 이 경로는 사용자가 즉시 공유를 요청한 경우에만 사용하며 기존 정기 슬롯은 유지한다.

사용자가 기사 공유에 아티스트 사진을 명시적으로 요청한 경우 `--brief`는 `promotion/briefs/<기사 ID>.json`의 문안 방향·사진을 사용한다. 원본 URL·출처·사진가·크레딧·대체 텍스트·JPEG 크기·SHA-256과 실제 요청을 기록한다. 발행 지시와 저작권자 허가는 구분하고, 확인되지 않은 이용 허락은 `unconfirmed`로 남긴다. 사진 크레딧을 포함한 최종 문안을 양쪽에서 다시 검수하며 전송 직전 원본 바이트를 대조한다. 최초 요청에 저장된 사진·문안 방향은 재실행으로 변경하지 않는다. 정기 게시와 `--brief` 없는 요청은 기존 글자 카드를 사용한다.

아티스트·가이드 소개는 `promotion/state/pages/on-demand/<artist|guide>-<ID>.json`에 공개 HTML·자체 제작 카드의 해시, 초안과 수정본, 양쪽의 정확한 문안 검수와 작업 ID를 저장한다. 정기 페이지와 같은 버전 한도를 사용하며 한쪽에서 반려되면 지적을 반영해 수정한 뒤 양쪽을 다시 검수한다. 승인 전에는 어느 쪽도 전송하지 않는다. 승인된 두 작업을 먼저 기록해 재시작 때 같은 검수·작업을 이어가며, 전송 직전 다시 계정·페이지·카드·중복을 확인한다. 기존 브라우저 게시도 실제 계정과 공통 큐의 공개 주소로 감지한다. 제한·인증 오류나 불확실한 응답은 이력으로 남기고 브라우저 작성창으로 대체하지 않는다. 브라우저는 계정 연결·보안 확인과 결과 화면 확인에 사용한다.

비정기 발행 검증(2026-10-20): `7ae6eb9`를 두 서버에 반영하고 자동화 서버의 일회성 systemd 작업으로 백예린 기사 문안을 새로 작성·검수·게시했다. Threads 16:51, Instagram 16:52 KST 게시를 공식 API와 로그인 화면에서 확인했다. 같은 명령의 재실행으로 큐가 바뀌지 않았고 각 계정에 같은 기사 게시물이 1건씩만 있었다. 기존 작업·6개 타이머·다음 날 선우정아 예약은 유지했다. 로컬·두 서버 114개 테스트·26페이지 검사 통과. 프런트엔드 변경은 없으며 비로그인 노출·유입 성과는 이 검증에 포함하지 않는다.

문안은 가사 화자의 상황과 실제 아티스트의 경험을 구분하고 해설을 공식 의도로 단정하지 않는다. 검수에는 공개 페이지의 본문·출처 링크를 함께 전달하며 사실은 원 출처와 대조한다. 가사 전문·전체 번역·긴 인용은 SNS에 옮기지 않는다. 같은 날 한 플랫폼에 이미 게시했으면 정기 슬롯을 추가 발행하지 않는다. 명시적 즉시 요청만 기존 예외 규칙을 적용한다.

생성·검수는 [문체 지침](../promotion/voice.md)과 편집 스킬을 공통으로 읽는다. 자체 계정은 공식 API에서 계정 일치를 먼저 확인한 뒤 최근 공개 게시물의 본문·링크·게시일만 가져와 중복과 문체를 비교한다. 검수에는 링크를 붙인 최종 게시 문안 전체를 전달하며, 같은 날의 Threads·Instagram 동시 게시는 플랫폼별 한 번씩 허용한다. Codex는 임시 작업 디렉터리에서 공개 자료만 전달받으며 셸·앱·플러그인·다중 에이전트·브라우저 조작 기능을 끈다. 웹 검색은 실시간으로 사용하고 인증 파일을 프롬프트에 넣지 않는다. 작성·각 검수는 3분이며 페이지 문안은 위 수정·대체 절차를 따른다(기사 문안의 별도 2개 버전 한도는 유지). 사용량·시간 제한 시 유료 API로 대체하지 않는다. 준비 서비스의 전체 제한은 20분이다.

Threads의 가사·곡 배경·가이드 소개는 해당 페이지의 공개된 자체 제작 타이포그래피 카드를 사용한다. 페이지의 아티스트 사진·앨범 커버를 SNS로 자동 전용하지 않는다. 예전 뉴스 작업을 복구할 때는 기존 `promotion/media.json`의 `topicKey`·출처·이용 권한·승인일·대체 텍스트 검증을 그대로 적용한다. 정기 준비는 새 뉴스 작업을 만들지 않는다.
Meta 개발자 앱에서 본인 계정 `indiekdotcom`만 연결한다. Threads는 기본 정보·게시 권한, Instagram은 프로페셔널 계정의 기본 정보·콘텐츠 게시 권한을 사용한다(캐러셀도 같은 권한). 대화 에이전트의 추가 Threads 권한은 위 표를 따른다. 앱 심사나 계정 전환이 필요한지는 실제 대시보드에서 확인한다. 최초 승인은 브라우저에서 하고 장기 토큰을 서버의 `~/.config/indiek-promotion/credentials.json`에 0600으로 저장한다. 토큰을 Git·문안·채팅·명령 인자에 넣지 않는다.

인증 JSON의 플랫폼별 항목은 `threads` / `instagram`이며 `userId`, `token`, `issuedAt`, `expiresAt`(ISO 날짜)가 필요하다. 선택 항목 `scopes`에는 승인 화면에서 받은 권한 목록을 기록한다. Instagram API 기본 버전은 `v26.0`이다. 선택적인 Matomo 항목은 `matomo.token`으로, 사이트 4만 읽는 별도 토큰을 사용한다. 안전한 로컬 파일을 준비한 뒤 `npm run promotion -- credentials --stdin < /secure/path/credentials.json`으로 가져오면 기존 다른 플랫폼 설정은 유지한다. 연결하지 않은 통계는 미측정으로 보고하며 Search Console은 수동 확인이다.

실행 결과는 `promotion/state/queue.json`, 페이지 문안·검수는 `promotion/state/pages/`, 캐러셀은 `promotion/state/carousels/`, 기사 문안은 `promotion/state/stories/`, 대화는 `promotion/state/engage/`, 주간 보고는 `promotion/state/reports/`에 저장한다. 과거 뉴스 기록은 `promotion/state/news/`에 보존한다. 이 상태 디렉터리와 자격 증명은 배포 복사·Git 대상에서 제외하고 보존한다. **자동 게시 기록의 기준은 실행 서버**다. `docs/promotion.md`의 `automatic-promotion` 구간을 로컬로 병합하며 수동 기록이나 서버 로그를 통째로 덮어쓰지 않는다. SNS 게시기는 Git push를 실행하지 않는다. 아래 매거진 발행기만 승인 범위에서 기사와 생성 결과물을 push한다.

```sh
# 점검 및 즉시 중단
journalctl --user -u indiek-promotion-threads.service -n 50 --no-pager
systemctl --user disable --now indiek-promotion-prepare.timer indiek-promotion-threads.timer indiek-promotion-instagram.timer indiek-promotion-engage.timer indiek-promotion-weekly.timer
# 답글만 중단 (게시 타이머 유지)
npm run promotion -- engage pause
```

사용자가 재개를 요청하면 먼저 계정·현재 큐의 제한과 미확인 전송을 대조한 뒤 위 5개 타이머를 `enable --now`한다. 지난 슬롯을 새 예약으로 바꾸거나 이미 게시된 소개를 다시 보내지 않는다.

공개 원문·계정과 필요한 경우 이미지까지 확인한 뒤 보낸다. 기존의 미전송 정적 소개 예약은 일일 소식 정책으로 전환할 때 `superseded`로 기록하며 삭제하지 않는다. 이미 생성·제출·게시된 작업은 바꾸지 않는다. `publishing`·`submitted`는 게시 ID나 정확히 일치하는 최근 문안으로 조회하며 새로 전송하지 않는다. `held`·`creating` 또는 `pausePlatform`이 있으면 실제 계정과 로그를 확인한다. 원인을 해결해도 불확실한 작업을 `ready`로 바꾸지 않는다. 인증·플랫폼 제한이 해소된 경우에만 상태 백업 후 해당 `pausePlatform`을 해제하고 타이머를 시작한다. 기존 큐를 삭제해서 재시도하지 않는다. 토큰은 만료 7일 전부터 갱신하며 갱신 실패·만료 시 재연결 전까지 전송하지 않는다.

`API access blocked`(HTTP 400, code 200)가 나오면 [Meta 개발자 앱](https://developers.facebook.com/apps/1121963200285516/dashboard/)의 계정 확인·필수 조치부터 확인한다. 2026-10-21에는 개발자 계정의 비정상 활동 감지에 따른 이메일 인증 요구가 원인이었으며, 사용자가 인증한 뒤 기존 자격 증명으로 양쪽 계정·최근 게시물 조회가 복구됐다. 이 오류를 토큰 만료로 단정하거나 새 앱·계정으로 우회하지 않는다. 복구 후 게시하지 않는 계정·최근 게시물 조회로 확인하고 실제 발행 여부는 게시 ID·고유 주소로 대조한다. 지난 2시간 슬롯은 재전송하지 않는다.

예약 게시기의 중복 확인은 해당 플랫폼의 계정에서 수행한다. 이 사전 확인을 포함한 전송 전 실패는 작업을 `held`로 기록하고 플랫폼·단계를 오류에 남긴다. 인증·제한 오류는 `pausePlatform`과 실패 종료 코드도 남기며, 불확실한 `publishing`·`submitted`는 그대로 보존한다. `status`의 준비 상태만 보지 말고 서비스 실행 결과와 작업 이력을 함께 확인한다.

최초 설치 확인(2026-10-19, 일일 소식 전환 전): 원격 테스트 68개 통과, 타이머 3개 활성화, Codex로 공개 원문 기반 문안 3개 준비. Threads와 Instagram 모두 기본 정보·게시 권한만 연결하고 서버에서 본인 계정 일치·기존 게시물 각 1건 조회를 확인했다. Instagram은 사용자 승인으로 공개 크리에이터 계정으로 전환했다. Threads 초기 갱신 기준은 발급 후 59일로 보수적으로 기록했으며, Instagram 만료 시각은 Meta 디버거로 확인한 `2026-12-18T11:07:37Z`다. 공유 이미지·공개 목록 배포 후 최종 dry-run에서 3건 모두 원문·이미지 확인을 통과했다. 공개 목록을 사용하는 `prepare`도 기존 예약을 보존하며 통과했다. 첫 전송은 10월 20일 10:00 KST Threads 예약이며, 실제 게시·외부 노출은 아직 미검증이다. 서버의 이전 미커밋 셋업은 `indiek automation setup before deployment 2026-10-19` stash에 보관했으며 기존 큐·토큰은 그대로 유지했다.

일일 소식 전환 확인(2026-10-19): 수집·Threads·Instagram·주간 보고 타이머 4개를 활성화하고 원격 홍보 테스트 31개를 통과했다. 두 API 계정 일치와 기존 공개 게시물 본문 조회를 확인했다. 첫 수집의 문안·이력 전달 문제를 수정한 뒤 같은 날 자료의 원문과 최종 문안을 다시 검수해 BOL4 공연 소식 1건을 10월 20일 10:00 KST에 준비했다. 승인 이미지가 없어 Instagram은 제외했다. 미전송 정적 예약 3건은 대체 상태로 보존했다. 실제 뉴스 전송은 아직 하지 않았다. 후속 배포 요청으로 `7112a75`를 두 서버에 반영했다. 직접 동기화했던 파일 22개와 로컬 소스의 일치를 확인하고 `daily news source before Git deployment 2026-10-19` stash로 보존한 뒤 fast-forward했다. 기존 런타임 파일 10개·자격 증명이 바뀌지 않았고 타이머 4개와 예약 1건을 유지하며 dry-run을 통과했다. 전환 전 코드·큐·로그 백업은 `promotion/state/backups/`에 있다.

## 매거진 자동 발행

`skills/indiek-editorial/`이 집필 기준의 원본이다. 로컬 스킬은 이 디렉터리를 연결하고 실행기는 매번 직접 읽으며 해시를 검수 기록에 남긴다. `content/stories/`는 승인 원고·출처·검수 결과, `content/authors.json`은 실제 작성자, `editorial/topics.json`은 향후 주제 후보다. 이미 발행한 주제는 기사 데이터로 제외한다. 새 기고자·이미지·아티스트 등록과 코드 변경은 자동 발행 범위 밖이다.

```sh
npm run editorial -- status
npm run editorial -- prepare   # 조사·집필·검수만, 공개하지 않음
npm run editorial -- run       # 승인된 예약일일 때 준비·커밋·push·배포
node deploy/install-editorial.mjs
systemctl --user list-timers 'indiek-editorial*' --no-pager
```

타이머는 매일 03:00 KST에 조건을 확인한다. 기본 화·금, 이전 실패가 있을 때 다음 날 재시도하며 하루 1편·최근 7일 최대 2편을 넘지 않는다. 하루 주제 3개 × 초고 포함 4개 버전, 전체 3시간을 상한으로 둔다. 각 시도를 모델 호출 전에 디스크에 저장해 재시작해도 예산이 초기화되지 않는다. 인증·네트워크·계정 한도는 품질 실패와 구분해 중단하고 유료 API로 전환하지 않는다. 놓친 시간에 여러 편을 몰아 내지 않는다.

사실 검수와 문체·독창성 검수는 별도 호출로 정확한 최종 원고를 확인한다. 원문에서 짧은 근거를 다시 찾아 확인하고 원고 해시가 달라지면 승인을 재사용하지 않는다. 자동 원고는 실제 취재자나 경험을 사칭하지 않으며 About과 기사에 AI 활용을 알린다. 모델 검수는 오류가 없다는 보증이 아니므로 수정 요청을 계속 받는다. 월 1일 07:00 KST에는 원작자·원문·독자 반응을 재확인해 `editorial/state/references-YYYY-MM.json`에 남긴다. 참고 목록·지침 개정은 그 결과를 읽고 별도로 수행한다.

발행은 `editorial/state/worktrees/`의 분리된 체크아웃에서 빌드·검증한 뒤 `content/stories/*.json`과 생성된 `dist/`만 커밋한다. origin/main이 바뀌면 force push하거나 자동 병합하지 않고 보류한다. SSH 별칭 `indiek-publish`는 강제 명령 `/usr/local/bin/indiek-editorial-receive`만 실행하는 전용 키다. 수신기는 origin/main·변경 경로·심볼릭 링크·깨끗한 운영 체크아웃을 확인하고 임시 worktree에서 검사한 뒤 fast-forward한다. 공개 결과물이 다르면 이전 커밋으로 복구한다. 이 키로 일반 셸·포트 포워딩을 허용하지 않는다. GitHub 쓰기 키는 이 저장소의 전용 deploy key로만 사용한다.

실행 전과 발행 후에는 자동화 서버 체크아웃을 origin/main으로 fast-forward한다(`scripts/editorial/sync.mjs`). SNS 게시기는 `docs/promotion.md`의 자동 구간만 서버 상태에서 다시 쓴다. 그래서 그 구간만 바뀐 경우에는 커밋된 파일로 되돌린 뒤 갱신하고, 자동 구간을 다시 생성한다. 로컬에서 기록을 커밋해도 발행이 멈추지 않는다. 자동 구간 밖을 서버에서 수정했거나 다른 파일이 바뀌어 있으면 갱신하지 않고 실패한다.

`editorial/state/YYYY-MM-DD.json`에 시도·탈락 이유·승인 원고·커밋·배포 단계를 보존한다. push 또는 배포 응답이 불확실하면 같은 커밋을 확인하며 새 기사를 만들지 않는다. 이전 날짜의 미확인 커밋은 운영자가 GitHub·운영 페이지의 revision을 대조해 정리한다. 상태 파일이나 로그를 삭제해 재시도하지 않는다.

새 공개 기사는 다음 일일 SNS 슬롯에 우선 준비한다. 문안 생성과 플랫폼별 최종 검수는 각각 3분, 초안 포함 하루 2개 버전으로 제한한다. 어느 플랫폼에서든 문안 문제가 나오면 공통 문안을 고쳐 양쪽을 다시 검수하며, 기존 탈락 이유와 문안을 보존한다. 최종 문안은 기사와 독립 비교하고, 전송 직전 공개 기사 revision·공유 이미지·계정·당일 기존 게시물을 다시 확인한다. 정기 게시는 플랫폼별 하루 최대 1건이며 기사 홍보에는 자체 제작 글자 이미지를 사용한다. 사용자 지정 비정기 SNS 공유는 위 `story-now` 절차를 따른다. 실제 전송·원격 확인은 기존 SNS 게시기가 담당한다. 예약·보류를 게시 성공으로 기록하지 않는다.

최초 설치 확인(2026-10-20): 발행·월간 자료 점검을 포함해 타이머 6개가 활성화됐다. 첫 기사는 수동 발행으로 기록해 당일 추가 발행을 막았다. SNS 수정본은 독립 검수와 공개 revision·이미지 확인을 통과해 10월 21일 10:00 KST Threads·10:15 KST Instagram에 준비됐다. 예약 단계이며 아직 전송하지 않았다. 실제 문안과 결과는 [홍보 기록](../docs/promotion.md)을 따른다.

```sh
# 발행만 중단 (SNS 중단은 위 별도 타이머 참조)
systemctl --user stop indiek-editorial.timer indiek-editorial.service
journalctl --user -u indiek-editorial.service -n 50 --no-pager
```

## Search Console 점검

자동화 서버가 매일 04:20 KST(03:00 매거진 실행 뒤)에 Google Search Console 공식 API로 사이트맵과 색인 상태를 확인한다. 로컬 컴퓨터와 브라우저 로그인 없이 동작한다. Search Console 화면의 `색인 생성 요청`은 공개 API가 없어 자동화하지 않는다. Indexing API는 채용 공고·라이브 방송 페이지 전용이라 사용하지 않는다.

- 빌드는 페이지의 제목·설명·구조화 데이터·본문이 마지막으로 바뀐 날(KST)을 사이트맵 `<lastmod>`로 기록한다([sitemap.mjs](../scripts/sitemap.mjs)). 커밋된 `dist/sitemap.xml`의 날짜를 이어 쓰며 공통 머리말·자산 버전만 바뀐 페이지는 날짜를 옮기지 않는다.
- 운영 사이트맵이 마지막 제출본과 다르면 API로 다시 제출하고, 사이트맵의 모든 URL을 URL 검사 API(속성당 하루 2,000건)로 확인한다.
- 결과는 `promotion/state/search-console/`의 `latest.md`·`latest.json`·`reports/YYYY-MM-DD.json`에 남고 월요일 주간 보고의 Search Console 항목에 요약된다. 미색인 페이지, 사이트맵 수정일 이후 다시 읽히지 않은 페이지, Google이 다른 대표 URL을 고른 페이지를 표시하며 수치를 추정하지 않는다.

최초 연결은 사용자가 진행한다. 키는 Git·문서·채팅에 넣지 않는다.

1. Google Cloud 프로젝트에서 `Google Search Console API`를 사용 설정한다.
2. 서비스 계정을 만들고 JSON 키를 발급한다. 프로젝트 IAM 역할은 부여하지 않는다.
3. Search Console `https://indiek.com/` 속성의 설정 → 사용자 및 권한에서 서비스 계정 이메일을 `전체` 권한 사용자로 추가한다. 사이트맵 제출과 URL 검사에 소유자 권한은 필요 없다.
4. 키를 자동화 서버의 `~/.config/indiek-search-console/service-account.json`에 mode 600으로 둔다.

```sh
scp service-account.json <automation-server>:.config/indiek-search-console/service-account.json
# 이하 자동화 서버의 ~/projects/indiek에서
node deploy/install-search-console.mjs
chmod 600 ~/.config/indiek-search-console/service-account.json
node scripts/search-console/run.mjs check    # 읽기 전용: 권한과 사이트맵 상태
node scripts/search-console/run.mjs daily    # IndexNow, 바뀐 사이트맵 재제출과 전체 URL 검사
node scripts/search-console/run.mjs status
cat promotion/state/search-console/latest.md
systemctl --user list-timers indiek-search-console.timer --no-pager
```

최초 연결(2026-11-09): 서비스 계정을 `전체` 권한 사용자로 추가하고 `check`에서 `siteFullUser`를 확인했다. systemd로 실행한 첫 `daily`는 사이트맵을 다시 제출하고 37개 URL을 약 4분 30초에 검사했다(색인 34/37). URL당 약 7초가 걸리므로 페이지가 120개를 넘으면 서비스의 `TimeoutStartSec`(15분)을 늘린다.

서비스 계정 키가 없으면 `daily`는 Google 쪽에 `연결 안 됨`만 기록하고 Google에 아무것도 보내지 않는다(아래 IndexNow는 그대로 실행한다). 인증·권한·할당량 오류는 실패 종료 코드로 남으며 `journalctl --user -u indiek-search-console.service -n 50 --no-pager`로 확인한다. 중단은 `systemctl --user disable --now indiek-search-console.timer`다.

### Bing · IndexNow

Bing과 다른 참여 검색엔진에는 [IndexNow](https://www.indexnow.org/documentation)로 바뀐 페이지를 알린다. 계정이나 비밀 키가 필요 없으며, 같은 `daily` 실행이 Google 연결과 별개로 처리한다.

- 키는 `content/catalogue.json`의 `site.indexNowKey`(공개 값)다. 빌드가 `dist/<key>.txt`에 키만 적고, `npm run check`가 그 내용과 다른 루트 `.txt`가 남지 않았는지 확인한다. 키를 바꾸면 이전 키 파일을 지운다.
- 첫 실행은 사이트맵의 URL별 `<lastmod>`를 기준으로 기록만 한다. IndexNow는 설정 뒤의 변경을 알리는 용도라([FAQ](https://www.indexnow.org/faq)) 이전 페이지는 사이트맵에 맡긴다. 이후 실행은 마지막으로 접수된 기록과 비교해 추가·수정일 변경·삭제된 URL만 `https://api.indexnow.org/indexnow`로 한 번에 보낸다. 이 주소로 보낸 URL은 참여 검색엔진끼리 공유된다. 보내기 전에 운영 사이트의 키 파일이 키를 돌려주는지 확인한다.
- HTTP 200·202는 접수로 본다. 그 밖의 응답, 네트워크 오류, 키 파일 불일치는 실패 종료 코드로 남기고 이전 기록을 유지해 다음 실행에서 같은 URL을 다시 보낸다. 결과는 `latest.json`의 `indexNow`와 `latest.md`의 IndexNow 줄에 남는다.
- Bing Webmaster Tools에는 사용자가 직접 로그인해 `Import from Google Search Console`로 `https://indiek.com/`을 등록한다. 소유권 확인과 사이트맵이 함께 넘어오므로 Bing용 확인 태그는 두지 않는다.

## 참여 API

상태(2026-11-09): **운영 설치 완료.** 사용자 승인 후 웹 서버에 `30f85f3`을 반영했다. 연말 투표는 `draft`다. 투표 화면(`/polls/<id>/`)·요청 화면(`/request/`)과 개인정보 안내 `#participation`은 2026-11-10 구현해 2026-11-12 배포했다(`ac69ab8`). 요청 화면은 공개 중이고, 투표 화면은 `status`를 `published`로 바꾼 배포부터 공개된다.

- 설치 전 서버 확인(읽기 전용):
  - 자동화 서버의 발행기 PATH와 웹 서버 수신기(root 키)의 PATH 모두 `no-cargo`다.
  - 자동화 서버에는 `~/.cargo/bin`이 있지만 `indiek-editorial.service`가 PATH를 고정해 보이지 않는다.
  - 웹 서버에 C 컴파일러(gcc 13.3)가 있어 `build-essential`은 설치하지 않았다.
- 설치한 것:
  - `indiek-build` 계정과 그 계정에만 Rust 1.99.1. rustup 설치 파일 SHA-256 확인, 셸 설정 파일 변경 없음, root PATH에 cargo 없음.
  - 서버에서 `cargo test` 26개 통과 후 릴리스 빌드(6.4MB, 테스트 포함 185초).
  - `indiek-api` 서비스(`127.0.0.1:8787`, `api check`: 23곡·21명·투표 1개 정의)와 백업 타이머(첫 백업 생성, 다음 04:40 KST).
  - Nginx·logrotate 설정. 적용 전 운영 설정이 직전 저장소 버전과 같음을 확인했고, 이전 설정은 `/root/indiek.com.nginx.20261109180136`에 백업했다.
- HTTPS 확인:
  - `/api/health` JSON 200, 초안 투표 결과 404, 다른 Origin의 POST 403.
  - `api.log`에 IP·User-Agent가 없고, reload 뒤 `/api/` 요청은 `access.log`에 남지 않는다.
  - 서비스 중지 동안 `/api/`는 JSON 503이고 홈·아티스트·곡 페이지는 200이다. 확인 뒤 다시 시작했다.
- 로컬 검증: `cargo test` 26개, 실제 바이너리의 serve·check·backup·requests 명령, nginx 1.28 컨테이너에서 이 저장소의 [nginx.conf](nginx.conf)로 `nginx -t`와 프록시 동작.

`api/`의 Rust 서비스 `indiek-api`가 웹 서버의 `127.0.0.1:8787`에서 systemd 시스템 서비스로 실행된다. Nginx는 `/api/`만 프록시하고 페이지는 지금처럼 정적으로 제공한다. 같은 출처라 CSP는 바꾸지 않는다(`connect-src 'self'`). API가 멈추면 `/api/`는 JSON 503을, 결과 조회는 마지막 캐시를 돌려주며 페이지·재생·Saved는 영향을 받지 않는다. Matomo 등 공유 서버의 다른 서비스는 건드리지 않는다. 엔드포인트·투표 정의 형식은 [README](../README.md#participation-api)를 따른다.

| 원본 | 적용 위치 |
| --- | --- |
| [indiek-api.service](api/indiek-api.service) | `/etc/systemd/system/indiek-api.service` |
| [indiek-api-backup.service](api/indiek-api-backup.service), [indiek-api-backup.timer](api/indiek-api-backup.timer) | `/etc/systemd/system/` (매일 04:40 KST) |
| [nginx.conf](nginx.conf) (`/api/` 프록시 포함) | `/etc/nginx/sites-available/indiek.com` (기존 방식) |
| [logrotate-indiek.conf](logrotate-indiek.conf) | `/etc/logrotate.d/indiek` (`api.log` 추가, 같은 30일 규칙) |

실행 계정은 로그인할 수 없는 시스템 계정 `indiek-api`, 바이너리는 `/usr/local/bin/indiek-api`, DB는 `/var/lib/indiek-api/indiek-api.sqlite3`(WAL, `synchronous=NORMAL`, `busy_timeout` 5초, 쓰기 연결 1개·읽기 풀 4개), 백업은 `/var/lib/indiek-api/backups/`다. 서비스는 `/projects/indiek`을 읽기 전용으로만 보고 `dist/catalogue.js`와 `content/polls.json`이 바뀌면 30초 안에 다시 읽으므로 사이트 배포에 재시작이 필요 없다. 새 파일이 잘못되면 오류를 남기고 이전 목록을 유지한다.

[nginx.conf](nginx.conf)의 `/api/` 설정은 API 설치와 무관하게 적용해도 안전하다. 서비스가 없으면 `/api/`만 JSON 503을 돌려주고, 결과 캐시 `/var/cache/nginx-indiek-api`는 Nginx가 직접 만든다(상위 `/var/cache`는 항상 있음). 그래서 다른 이유로 nginx.conf를 먼저 설치해도 `nginx -t`가 실패하지 않는다.

### push 전 확인: 자동 검사에 cargo가 보이지 않아야 한다

2026-11-09 확인 결과 두 곳 모두 `no-cargo`(위 상태 참조). 서버 설정이 바뀌면 다시 확인한다.

`npm run check`는 cargo가 PATH에 있으면 `cargo test`를 실행한다. 매거진 발행기(자동화 서버 사용자 서비스, `PATH=%h/.npm-global/bin:/usr/local/bin:/usr/bin:/bin`)와 수신기(웹 서버 SSH 강제 명령, sshd 기본 PATH)는 새 체크아웃에서 300초 제한으로 검사하므로, cargo가 보이면 Rust 전체 빌드가 시작돼 발행이 실패할 수 있다. API 브랜치를 main에 올리기 전에 두 서버에서 아래 읽기 전용 명령이 모두 `no-cargo`를 출력하는지 확인한다.

```sh
# 자동화 서버: 발행기 서비스와 같은 PATH
ssh <automation-server> 'env -i HOME="$HOME" PATH="$HOME/.npm-global/bin:/usr/local/bin:/usr/bin:/bin" sh -c "command -v cargo || echo no-cargo"; ls -d "$HOME/.cargo/bin" 2>/dev/null || true'
# 웹 서버: 수신기 키가 등록된 계정을 찾고, 비대화형 SSH의 PATH에서 확인
ssh root@<web-server> 'grep -l indiek-editorial-receive /root/.ssh/authorized_keys /home/*/.ssh/authorized_keys 2>/dev/null; echo "PATH=$PATH"; command -v cargo || echo no-cargo; ls /usr/bin/cargo /usr/local/bin/cargo /root/.cargo/bin/cargo 2>/dev/null || true'
```

수신기 키가 root가 아닌 계정에 있으면 그 계정의 `~/.cargo/bin`도 없는지 본다. 어느 쪽에서든 cargo가 보이면 push 전에 그 실행 환경에 `INDIEK_SKIP_API_TESTS=1`을 설정하거나 해당 설치를 정리한다.

### 빌드 계정과 Rust

2026-11-09 승인: 웹 서버의 전용 계정 `indiek-build`에만 Rust를 둔다.

- rustup 설치 파일의 SHA-256을 확인하고 `--no-modify-path`로 설치해 셸 설정 파일을 바꾸지 않는다. cargo는 빌드 명령 안에서만 PATH에 넣으므로 root·수신기·다른 계정에는 보이지 않는다. apt의 `cargo`·`rustc`나 root 설치는 쓰지 않는다.
- 툴체인은 로컬 검증과 같은 1.99.1로 고정한다(크레이트 최소 1.94).
- 번들 SQLite 컴파일에 C 컴파일러가 필요하다. 웹 서버에는 gcc 13.3이 있다(2026-11-09 확인).
- 빌드 저장소는 운영 체크아웃 `/projects/indiek`의 복제본이다. 운영에 반영된 커밋을 그대로 빌드하며 GitHub 자격 증명이 필요 없다. 첫 빌드는 crates.io에서 의존성을 내려받는다.

```sh
# root, 최초 1회
command -v cargo rustc || echo "no system Rust"
cc --version || echo "C compiler missing: build-essential needs approval"
useradd --create-home --shell /bin/bash indiek-build
# 스크립트는 표준 입력으로 넘긴다. `sudo -i ... bash -c '여러 줄'`은 sudo가 인자를 다시 해석해 URL이 깨진다.
sudo -u indiek-build -H bash -eus <<'EOF'
cd "$HOME"
url="https://static.rust-lang.org/rustup/dist/$(uname -m)-unknown-linux-gnu/rustup-init"
curl --proto "=https" --tlsv1.2 -sSf -o rustup-init "$url"
echo "$(curl --proto "=https" --tlsv1.2 -sSf "$url.sha256" | cut -d" " -f1)  rustup-init" | sha256sum -c -
chmod +x rustup-init
./rustup-init -y --profile minimal --default-toolchain 1.99.1 --no-modify-path
rm rustup-init
git config --global --add safe.directory /projects/indiek
git config --global --add safe.directory /projects/indiek/.git
git clone /projects/indiek "$HOME/indiek"
"$HOME/.cargo/bin/cargo" --version
EOF
command -v cargo || echo "cargo not on root PATH (expected)"

# 배포할 때마다: 운영 체크아웃을 업데이트 절차대로 pull한 뒤 (4코어 기준 테스트+릴리스 빌드 약 3분)
sudo -u indiek-build -H bash -eus <<'EOF'
export PATH="$HOME/.cargo/bin:$PATH"
cd "$HOME/indiek" && git pull --ff-only && git log --oneline -1
cargo test --locked --manifest-path api/Cargo.toml
cargo build --release --locked --manifest-path api/Cargo.toml
EOF
```

메모리가 작은 서버에서 빌드가 멈추면 같은 명령 앞에 `CARGO_BUILD_JOBS=1`을 둔다. 빌드 계정을 지우면(`userdel -r indiek-build`) Rust와 빌드 저장소가 함께 제거된다.

### 최초 설치 (승인 후)

`git pull` 전 확인은 [업데이트](#업데이트) 절차를 따른다. 설정 변경 전 기존 Nginx 설정을 백업한다.

```sh
cd /projects/indiek
useradd --system --home-dir /var/lib/indiek-api --shell /usr/sbin/nologin indiek-api
install -o root -g root -m 0755 ~indiek-build/indiek/api/target/release/indiek-api /usr/local/bin/indiek-api
api() { runuser -u indiek-api -- env INDIEK_API_DB=/var/lib/indiek-api/indiek-api.sqlite3 \
  INDIEK_API_SITE_DIR=/projects/indiek/dist INDIEK_API_POLLS=/projects/indiek/content/polls.json \
  /usr/local/bin/indiek-api "$@"; }
api check
install -o root -g root -m 0644 deploy/api/indiek-api.service deploy/api/indiek-api-backup.service \
  deploy/api/indiek-api-backup.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now indiek-api.service
curl -s http://127.0.0.1:8787/api/health
systemctl enable --now indiek-api-backup.timer
systemctl start indiek-api-backup.service && ls -l /var/lib/indiek-api/backups

# Nginx: deploy/nginx.conf에 /api/ 프록시가 들어 있다(위 pull로 반영)
cp /etc/nginx/sites-available/indiek.com /root/indiek.com.nginx.$(date +%Y%m%d%H%M%S)
install -o root -g root -m 0644 deploy/nginx.conf /etc/nginx/sites-available/indiek.com
install -o root -g root -m 0644 deploy/logrotate-indiek.conf /etc/logrotate.d/indiek
nginx -t && systemctl reload nginx
chown www-data:adm /var/log/nginx/indiek/api.log && chmod 0640 /var/log/nginx/indiek/api.log
logrotate --debug /etc/logrotate.d/indiek
```

설치 후 확인: `https://indiek.com/api/health`가 JSON 200, 초안 투표 `…/api/polls/listeners-picks-2026/results`가 404, 다른 Origin의 POST가 403, `api.log`에 IP·User-Agent가 없고 기존 `access.log`에 `/api/` 요청이 섞이지 않는지 본다. `systemctl stop indiek-api` 동안 `/api/health`가 JSON 503이고 홈·아티스트 페이지가 200인지 확인한 뒤 다시 시작한다. `journalctl -u indiek-api -n 50 --no-pager`로 기동·카탈로그 로드를 확인한다.

### 운영

서비스의 파일 권한을 유지하도록 관리 명령은 위의 `api` 함수처럼 `indiek-api` 계정으로 실행한다.

```sh
api requests                          # 검토 대기 요청(JSON Lines). --status all|accepted|declined|done
api request-status <id> accepted      # pending · accepted · declined · done
api cleanup                           # 보관 기간 정리(서비스가 매시간 자동 실행)
api backup /var/lib/indiek-api/backups --keep 14
```

- 요청은 운영자가 확인하기 전에는 어디에도 공개하지 않는다. 사이트에 "Requested by readers"를 표시할 때도 요청 원문을 옮기지 않는다.
- 연말 투표 설정은 승인됨(2026-11-09): 12/10 12:00 ~ 1/1 00:00 KST, 최대 3곡, 결과는 마감 후 공개. 공개 승인 후 `content/polls.json`의 `status`를 `published`로 바꿔 `npm run build`한 사이트와 함께 배포한다. 같은 페이지가 개표 전에는 투표 화면, 마감 후에는 결과를 보여준다(결과는 API에서 읽는다). 조기 종료는 `closed`. 공개 알림은 `content/updates.json`에 별도로 추가한다.
- 참여 완료 수(W0 주간 표)는 공개 결과의 `ballots`와 `api requests --status all`로 센다.
- 백업은 같은 서버에만 둔다(디스크 장애 대비 아님). 서버 밖 사본이나 Litestream 실시간 복제는 필요해지면 별도로 정한다.

### 업데이트와 복구

```sh
# 새 바이너리 적용 (빌드 후)
systemctl start indiek-api-backup.service                       # 새 마이그레이션 전 백업
install -m 0755 /usr/local/bin/indiek-api /usr/local/bin/indiek-api.prev
install -o root -g root -m 0755 ~indiek-build/indiek/api/target/release/indiek-api /usr/local/bin/indiek-api
systemctl restart indiek-api && curl -s http://127.0.0.1:8787/api/health
```

```sh
# 이전 바이너리로
install -m 0755 /usr/local/bin/indiek-api.prev /usr/local/bin/indiek-api && systemctl restart indiek-api

# DB를 직전 백업으로 (마이그레이션은 앞으로만 적용되므로 새 마이그레이션을 되돌릴 때)
systemctl stop indiek-api
ls -1 /var/lib/indiek-api/backups | tail -3
install -o indiek-api -g indiek-api -m 0600 /var/lib/indiek-api/backups/indiek-api-YYYYMMDD-HHMMSS.sqlite3 /var/lib/indiek-api/indiek-api.sqlite3
rm -f /var/lib/indiek-api/indiek-api.sqlite3-wal /var/lib/indiek-api/indiek-api.sqlite3-shm
systemctl start indiek-api

# Nginx를 적용 전 설정으로 (logrotate 설정은 api.log가 없어도 무해하므로 그대로 둬도 된다)
install -o root -g root -m 0644 /root/indiek.com.nginx.<백업 시각> /etc/nginx/sites-available/indiek.com
nginx -t && systemctl reload nginx

# API 즉시 중단: 페이지·재생·Saved는 그대로, /api/만 JSON 503
systemctl disable --now indiek-api.service indiek-api-backup.timer
```

완전히 걷어낼 때는 위 중단과 Nginx 복원 뒤 `/etc/systemd/system/indiek-api*.{service,timer}`를 지우고 `systemctl daemon-reload`한다. `/var/lib/indiek-api`(DB·백업)의 보존 여부와 `indiek-api`·`indiek-build` 계정 삭제는 따로 정한다.

### 개인정보 안내

2026-11-10 [개인정보 안내](https://indiek.com/privacy-and-terms/#participation)의 원문(`scripts/build.mjs`, `LAST UPDATED / 10 NOVEMBER 2026`)에 반영했고 2026-11-12 배포했다. 영어 문구는 그 원문만 관리한다. 초안과 실제 동작을 대조해 다음을 고쳤다: 투표 토큰 해시는 실제 종료가 아니라 예정 종료(`closesAt`) 30일 뒤 삭제, 브라우저에 투표 여부 표시도 함께 저장, Nginx 빈도 제한은 솔트 없이 공유 메모리에 잠시 보관, 검토 전 요청은 검토 때까지 보관, 투표·요청은 Matomo로 보내지 않음. 수집 항목이나 보관 기간을 바꾸면 이 표와 원문을 함께 고친다.

| 항목 | 저장 방식 | 보관 |
| --- | --- | --- |
| 투표 선택 | 곡·아티스트별 합계와 총 투표 수만 저장. 어떤 투표가 무엇을 골랐는지는 남기지 않는다 | 결과 공개용으로 유지 |
| 투표 토큰 | 원본은 방문자 브라우저의 local storage(`indiek-polls-v1`, 투표 여부 표시 포함). 서버는 투표별 SHA-256 해시만 저장 | 예정 종료(`closesAt`) 30일 후 삭제 |
| 해설 요청 | 요청 종류, 곡·아티스트 ID 또는 140자 이하 텍스트, 접수 시각, 검토 상태. 연락처 칸 없음, 링크·이메일·전화번호 거부. 브라우저에는 저장하지 않음 | 검토 전에는 보관, 거절은 검토 30일 후 삭제, 수락·완료는 편집 기록으로 보관 |
| IP 주소 | API는 메모리의 빈도 제한에만 사용. 매일 자정(KST) 바뀌는 무작위 솔트로 해시하며 DB·API 로그에 쓰지 않음. Nginx의 쓰기 빈도 제한은 공유 메모리에서만 쓰고 거절 기록을 오류 로그 수준 아래(`info`)로 둔다 | API는 자정에 폐기, Nginx 제한 상태는 수 분 안에 만료 |
| API 접속 로그 | 시간·메서드·경로·응답 코드·크기·처리 시간·캐시 상태. IP·User-Agent·쿼리·본문 없음 | 30일(기존 회전 규칙) |
| Nginx 오류 로그 | API가 멈췄거나 응답하지 않을 때 IP를 포함한 요청 정보가 남을 수 있음(기존 안내 범위) | 기존 회전 규칙 |
| DB 백업 | 위 DB와 같은 내용 | 14일, 같은 서버 |

## 확인과 복구

- Latest deployment: 2026-11-13 `00ed240`
  - Check only: `npm run check` now stops the test files after 180 s (`scripts/time-limit.mjs`). It ends their whole process group and fails, instead of hanging or, under the article receiver's and publisher's 300 s timeouts, leaving a stuck test running. No `dist/`, Nginx or API change.
  - Production passed 309 tests and 88 pages with a clean checkout (51 s), including the three time-limit tests on Node 18; no test process was left running. Over HTTPS the home page, sitemap and `catalogue.js` equal the build, and `/api/health` reports 31 artists and 40 tracks.
  - The automation checkout was fast-forwarded with `scripts/editorial/sync.mjs` and passed the same full check (309 tests, 21 s); nothing was sent.
  - Rollback baseline: `9fda520`.
- Previous deployment: 2026-11-12 `e64f123` - 37 of 40 song pages complete and indexed (credits and sourced backgrounds for 19 songs, English Apple Music for youra, six pipeline songs at grade A); Hail to the Music, She (Feat. MRCH) and Don’t feel sad stay `noindex`. Production passed 306 tests and 88 pages after the first run stalled in `scripts/stories.test.mjs` for 6 h 41 min (cause not found; it passed alone and in a full rerun), which led to the time limit above. HTTPS (83 changed files, sitemap 85 URLs) and the 30 carousel decks matched. Rollback baseline: `d915d50`.
- Previous deployment: 2026-11-12 `a8fe5d8` - corrections from the human-sample check of five songs and one artist intro. Production passed 305 tests and 88 pages; HTTPS and the 30 carousel decks matched. Rollback baseline: `8d6d967`.
- Previous deployment: 2026-11-12 `f36e862` - catalogue batch 2 (five artists, eight songs; "Mask Dance" is the first instrumental song page). Production passed 305 tests and 88 pages; HTTPS, the shared player and the 30 carousel decks were checked. Rollback baseline: `dd7379c`.
- Previous deployment: 2026-11-12 `ac69ab8` - catalogue batch 1 (five artists, nine songs) and the reader request page `/request/`; the year-end poll stays `draft`. The first run failed one participation test because the web server's Node 18 has no global `crypto`; the test now uses Node's `webcrypto`. Rollback baseline: `68fc649`.
- Previous deployment: 2026-11-10 `68fc649` - Instagram commentary carousels built with the site (76 slides for 20 artists, about 8.1 MB). Production passed 267 tests and 60 pages, and the carousel list and slides are live over HTTPS. The automation checkout was fast-forwarded through `scripts/editorial/sync.mjs`, which restored and regenerated the automatic section of `docs/promotion.md` because the commit also changed that file. It then passed 117 promotion tests and confirmed all 20 decks match the live pages without sending anything. Rollback baseline: `a02ea43`.
- Previous deployment: 2026-11-09 `30f85f3`
  - Site (`5c59acf`): song pages under each artist (3 indexed, 20 `noindex`; sitemap 40 URLs) and the reworked starter-guide intro.
  - API (`30f85f3`): the participation API (`indiek-api`, backup timer, Nginx `/api/` proxy), installed as described in [참여 API](#참여-api).
  - Production passed 266 tests and 60 pages with a clean checkout; the API tests are skipped there because cargo is not on root PATH. Live song pages, robots tags, sitemap and `/api/` were verified over HTTPS.
  - The automation checkout ran `c1fd004` with the new SNS timers (Threads 16:00, Instagram Fri/Sun 17:00 KST, reply agent stopped).
  - Rollback baselines: site `09ad86d`; API `systemctl disable --now indiek-api.service indiek-api-backup.timer` and restore the backed-up Nginx file.
- Google 검색 등록: 2026-10-19 HTML 태그 소유권 확인 완료. 사이트맵 처리 상태 `성공`, 발견된 페이지 20개를 확인했고 홈페이지는 이후 `색인이 생성됨`으로 확인됐으며 Googlebot 스마트폰의 최근 크롤링은 2026-10-19 00:51:16이다. 실제 Google 검색에서도 홈페이지와 일부 상세 페이지가 노출된다. 현재 공개 사이트맵은 37개 URL이며 Search Console의 마지막 확인된 처리 결과는 20개다. 매거진 목록과 기사 두 주소의 색인은 아직 확인하지 않았다. 새 백예린 페이지는 당시 색인되지 않았지만 실시간 검사에서 `페이지 색인을 생성할 수 있음`으로 통과했다. 입문 가이드와 Artists 목록 페이지의 색인은 미확인이다. 실적·코어 웹 바이탈 보고서는 당시 데이터 처리 중이었다. 실제 색인 상태는 Search Console에서 별도로 확인한다.
- Matomo 최근 점검: 2026-10-19 새 버전 배포 후 운영 브라우저에서 허용 전 스크립트 미로드, 허용 후 페이지뷰·내부 이동·저장·Threads 유입 이벤트의 DB 반영, 쿼리 없는 URL 저장을 확인했다. 철회는 다른 열린 탭에도 반영됐고 두 탭의 후속 이동에서 DB 기록이 늘지 않았다. 점검으로 페이지뷰 3건·저장 1건·Threads 유입 1건이 포함되므로 자연 유입 성과로 계산하지 않는다. 실제 재생·공유 이벤트는 이번 운영 점검에서 발생시키지 않았다. 전체 방문 수가 아닌 통계를 허용한 방문만 집계하며 DNT·GPC 신호도 존중한다.
- 통계 비교 시 사이트 ID `4`, 날짜·시간대(`Asia/Seoul`), 방문 수와 페이지뷰의 구분을 먼저 확인한다. 실시간 보고서와 요약 보고서는 갱신 시점이 다르다. 현재 서버는 5분마다 아카이브를 실행하며 당일 보고서 캐시의 기본 유효기간은 15분이다. Reddit 게시글 조회수와 사이트 방문 수를 직접 비교하지 않는다.
- HTTPS 접속, HTTP·www 리다이렉트, 변경한 페이지·링크·검색·재생을 확인한다. 브라우저 모듈 오류가 나면 `.mjs` MIME 설정도 확인한다.
- 공통 플레이어는 [재생·페이지 이동 검증 항목](../AGENTS.md#콘텐츠-변경-시-함께-확인)을 데스크톱·모바일에서 확인한다. 동의 전에는 YouTube iframe·API 스크립트가 없고, 로드 후에는 하나만 있어야 한다. 가운데 감상창·최소화·Saved 목록 변경·다음 곡 재생도 같은 iframe을 유지해야 한다. 실제 곡 종료 후 다음 곡 시작, 마지막 곡 정지, Auto-next 해제와 자동 재생 차단 안내를 확인한다. 내부 이동 시 Matomo 페이지 조회가 동의한 방문에만 기록되는지도 확인한다.
- 실패하면 깨끗한 체크아웃에서 기록한 이전 커밋으로 복구한다. Nginx 설정도 바꿨다면 백업을 복원하고 검사 후 reload한다.
