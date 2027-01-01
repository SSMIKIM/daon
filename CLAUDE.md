# 작업 전에 꼭 읽기

이 저장소는 다온쏘잉시스템 홈페이지(www.daonsewing.com)입니다.
작업을 시작하기 전에 **`HANDOVER.md`(인수인계 문서)를 먼저 끝까지 읽어 주세요.**

핵심 규칙 요약:
- 사용자에게는 항상 한국어로, 쉽게 답하기 (사용자는 개발자가 아님)
- 수정은 `factory` 브랜치 → 미리보기(https://factory-daon.seumi7145.workers.dev/preview)에서 웹·태블릿·모바일로 보여주기
- 사용자가 "배포해"라고 할 때만 `main`에 반영
- `scripts/home/source.html`을 고치면 `python3 scripts/home/build.py` 실행
- 비밀번호·비밀 키는 묻거나 다루지 않기
