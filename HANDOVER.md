# 다온쏘잉시스템 홈페이지 인수인계 문서

> 새 대화에서 이어서 작업할 때 **이 문서를 먼저 끝까지 읽고** 시작해 주세요.
> (작성: 2027-01-01, 이전 Claude 대화에서 정리)

비밀번호, 비밀 키(Supabase service_role / secret key, DB 비밀번호, OAuth client secret), 관리자 비밀번호는 이 문서에 **넣지 않았고, 앞으로도 묻거나 다루지 않습니다.**

---

## 1. 사용자(운영자)와 대화 규칙

- **항상 한국어로, 쉽게** 답하기. 사용자는 "개발자가 아니라 뭐 하라는 건지 모르겠다"고 한 적이 있음. 영어로 답해서 여러 번 지적받음 → 작업 결과 보고도 꼭 한국어.
- 가능한 일은 **직접 해 주기** (사용자에게 코드·명령어를 시키지 않기).
- 수정 결과를 보여줄 때는 **웹·태블릿·모바일 화면을 모두** 볼 수 있게 (아래 미리보기 주소의 `/preview` 사용).
- 사진 파일로 결과를 보여주는 것보다 **미리보기 사이트 주소**를 주는 걸 선호함.

## 2. 배포 규칙 (중요)

1. 모든 수정은 먼저 **`factory` 브랜치**에만 올림 → 미리보기 사이트에서 확인.
2. 사용자가 **"배포해"**라고 할 때만 `main`에 합쳐서(fast-forward) 실제 사이트에 반영.
3. 배포 후 실제 사이트에 새 코드가 들어갔는지 직접 확인하고 알려주기 (보통 push 후 1~2분).

| 구분 | 주소 | 브랜치 |
|---|---|---|
| 실제 사이트 | https://www.daonsewing.com | `main` |
| 미리보기 | https://factory-daon.seumi7145.workers.dev | `factory` |
| 미리보기(화면 크기별) | https://factory-daon.seumi7145.workers.dev/preview | `factory` |

- `/preview?path=/%23product-1` 처럼 `path`로 특정 페이지를 바로 열 수 있음 (모바일·태블릿·웹 한 번에 보기).
- GitHub에 push하면 Cloudflare Workers(OpenNext)가 자동으로 빌드·배포함. 빌드 결과는 커밋의 check-run "Workers Builds: daon"에서 확인.
  - 주의: factory와 main이 같은 커밋이면 check-run이 하나만 보일 수 있음 → 실제 사이트 HTML에 새 코드가 들어갔는지 직접 확인하는 게 확실함.

## 3. 사이트 구조

- 저장소: **GitHub `SSMIKIM/daon`** (Next.js 16, Cloudflare Workers + OpenNext)
- 데이터베이스/로그인/파일: **Supabase** 프로젝트 ref `dqqubjjpasucjacloftr` (대시보드 계정 이름 skyhyun8708, GitHub로 로그인)
  - 공개 키(publishable): `sb_publishable_C-8TtZDflHrevptsQsb5pQ_2D-WpRyk` (브라우저에 노출돼도 되는 키)
  - REST/Auth/Storage를 fetch로 직접 호출, 권한은 RLS + `is_admin()` 함수
  - 테이블 변경은 `supabase/NN_*.sql` 파일로 저장하고 **Supabase SQL 편집기에서 실행** (지금까지 03~16 모두 실행 완료)

### 주요 파일

| 파일 | 내용 |
|---|---|
| `scripts/home/source.html` | **홈페이지("/") 전체** (HTML+CSS+JS 한 파일). 회사소개, 제품 목록/상세, 자동화, 회사 안내 등 |
| `scripts/home/build.py` | source.html → `app/home-html.ts` 로 변환. **source.html 고친 뒤 `python3 scripts/home/build.py` 꼭 실행** |
| `app/route.ts` | "/" 요청에 home-html 응답 |
| `app/msg/` | **관리자 페이지** (`/msg`, 비밀번호 로그인). 제품·공장·회원·토큰·방문자 관리 |
| `app/msg/product-detail-fields.tsx` | 제품 상세 입력칸(간단 스펙, 제품 정보 갤러리, 외형 치수 그림, 사양 표) |
| `app/factory/` | **봉제 공장 찾기** (`/factory`) 지도·목록·토큰·공장 등록 신청 |
| `components/factory-map.tsx` | 전국/시도 지도 (public/maps/*.json) |
| `lib/supabase.ts` | Supabase 호출 함수, 타입(DbProduct 등) |
| `lib/image.ts` | 사진 줄이기 `shrink`, 외형 치수용 자동 자르기 `trimToObject` |
| `app/preview/` | 화면 크기별 미리보기 도구 |
| `public/track.js`, `app/msg/visit-admin.tsx` | 방문자 통계 (관리자 기기·봇 제외) |

### 로컬에서 확인하는 방법 (작업자용)

- `app/layout.tsx`의 next/font 줄을 잠시 지우고 `npx next dev -p 3123` → Playwright로 화면 캡처 (Supabase 응답은 가짜 데이터로 대체).
- 끝나면 `app/layout.tsx` 원래대로, 생성된 `AGENTS.md` 삭제, `git checkout -- next-env.d.ts`.
- `www.daonsewing.com` 주소로 열면(Chromium `--host-resolver-rules`) 손님 화면, 그 외 주소는 미리보기 화면으로 동작함.

## 4. 기능별 현재 상태

### 제품 상세 (홈페이지 `#product-<id>`)
- 관리자 제품 목록의 **"비공개" 체크박스** (DB 컬럼 `preparing`)
  - **비공개**: 위 카드(사진·모델명 탭·제품명·영문명·설명·링크 복사) + "제품 정보"의 **유튜브 영상 카드만**. 안내문도 안 보임.
  - **공개**: 위 카드 → ① 간단 스펙(최대 6칸, 아이콘은 항목 이름으로 자동) → ② 제품 정보(맨 앞 유튜브 카드 + 사진 카드, 옆으로 넘기기) → ③ 제품 사양(외형 치수 그림 + 운영 정보 표) → 맨 아래 안내문 4줄. 입력 안 한 칸은 안 보임.
  - 미리보기 주소·관리자 기기에서는 비공개 제품에 노란 안내 줄만 추가로 보임.
- 2027-01-01 기준: **DA-3020SCFS(자동 웨빙 재봉기, id 1)만 공개**, 나머지 87개 비공개.
- 관련 DB 컬럼: `name_en`, `highlights`(jsonb [{k,v}]), `gallery`(jsonb [{img,title,text}]), `dimfig`(jsonb {front,side,w,d,h,note}), `sheet`, `yt_title`, `yt_text`, `youtube`, `preparing`
- **외형 치수 그림**: 관리자에서 정면·측면 사진 + 치수(mm)만 넣으면 자동으로 그려짐
  - 올릴 때 빈 배경 자동 자르기. **투명 PNG는 PNG 그대로 저장** (예전엔 JPG로 바뀌며 검게 나오던 문제 → 고침)
  - 두 사진은 같은 높이, 비율 고정. 반으로 나눈 칸 가운데에 `<정면>`, `<측면>`. CAD 도면 느낌의 양쪽 화살표 치수선.
  - 안내 문구 기본값 "※ 단위(mm), 가로 길이는 테이블 기준임" (제품마다 바꿀 수 있음)
  - **남은 일**: DA-3020SCFS의 정면·측면 사진은 예전 방식(JPG)으로 저장돼 있음 → 사용자가 관리자 ③에서 "바꾸기"로 다시 올려야 함.

### 홈페이지 기타
- 회사소개(소개·교육·A/S): 모바일·태블릿에서 글 3줄 + 펼치기 화살표
- 회사 안내: 탭 없이 한 페이지 (왼쪽 지도, 오른쪽 주소·전화·이메일·양평 창고·중국 사무실 + 공식 채널 아이콘)

### 봉제 공장 (`/factory`)
- **공개 중** (`app/factory/layout.tsx`의 `OPEN = true`)
- 전국 지도 → 시도 지도 → 시군구 클릭 시 목록으로 자동 스크롤. 공장 있는 지역은 파랑, 마우스 올리면 초록.
- 연락처 열람은 토큰 1개. 토큰 신청은 하루 최대 3개, 30초 뒤 자동 지급 (DB 함수 `request_tokens`, `claim_tokens`)
- 공장 등록 신청: 로그인 없이 누구나 (사진 필수). **관리자가 "공장으로 만들기"로 승인해야 지도에 올라감.**
- 회원 탈퇴: 회원 스스로(내 정보 → 회원 탈퇴) / 관리자(회원 목록 "탈퇴") — DB 함수 `delete_my_account`, `admin_delete_user`
- 봉제 공장 페이지에는 오른쪽 아래 카톡·전화 버튼 없음 (다른 페이지엔 있음)

### 간편 로그인 (구글 → 카카오 → 네이버)
- 구글·카카오: 동작 확인 완료
- 네이버: Supabase 커스텀 제공자 `custom:naver`, userinfo는 `https://www.daonsewing.com/api/naver-userinfo` (우리 프록시)
  - **남은 일**: 네이버 앱이 아직 '개발 중' → 손님 모두가 쓰려면 네이버 개발자센터에서 **검수 신청** 필요. 서비스 URL은 `https://www.daonsewing.com` 유지.
- 처음 로그인하면 이름·회사명(필수)·휴대전화 + 약관 동의를 받음

## 5. 하면 안 되는 것

- Supabase service_role / secret key, DB 비밀번호, OAuth client secret, 관리자 비밀번호를 **묻거나 입력하지 않기** (비밀 값은 사용자가 직접 붙여 넣음)
- "배포해" 없이 `main`에 올리지 않기
- 다른 사이트의 글을 그대로 베끼지 않기 (skysewingloen.com은 사용자 소유라 공장 데이터 가져오기 허락받음)
- developers.naver.com은 Claude가 접속할 수 없음 → 다른 방법으로 우회하지 말고 사용자에게 안내

## 6. 남은 일 / 참고

- DA-3020SCFS 외형 치수 사진 다시 올리기 (사용자)
- 네이버 로그인 검수 (사용자)
- 다른 제품들: 관리자에서 정보 채운 뒤 '비공개' 체크 해제하면 공개됨
- (제안만 했던 것) 토큰 신청·공장 등록 신청이 오면 이메일 알림 보내기
