# Suwon HS Space

수원고등학교 시간표, 급식, 학사일정 통합 사이트. TanStack Start + shadcn/ui + Better Auth + PostgreSQL(Drizzle).

## 명령

- `pnpm dev` 개발 서버 (포트 3000)
- `pnpm typecheck` / `pnpm lint` / `pnpm test` 커밋 전 세 가지 모두 통과해야 한다
- `pnpm build` 후 `pnpm start` 로 프로덕션 빌드 실행
- DB 변경은 `src/lib/db/schema.ts` 를 고치고 `pnpm db:generate` 로 `drizzle/` 에 마이그레이션을 만든다. 서버가 시작할 때 자동 적용된다

## 규칙

- 코드에 주석을 쓰지 않는다. 이름과 구조로 의도를 드러낸다.
- 기능은 `src/features/<이름>/` 에 모은다: `functions.ts`(createServerFn), `store.server.ts`(DB 읽기·쓰기), `queries.ts`(queryOptions), 컴포넌트, 순수 로직과 그 테스트.
- 비밀 값, DB, 외부 API 호출은 `createServerFn` 핸들러나 `*.server.ts` 안에서만 한다. 클라이언트가 import 하는 모듈의 최상위에서 서버 전용 모듈을 쓰지 않는다.
- DB에는 행 단위 보안이 없다. 권한은 서버 함수가 유일한 경계이므로 조회·수정 조건에 항상 세션의 사용자 ID를 넣는다.
- DB 읽기·쓰기 함수는 `Db` 를 인자로 받게 만들고 `createTestDb()`(PGlite)로 테스트한다.
- 개인 데이터를 다루는 서버 함수는 `authMiddleware`, `staffMiddleware`(교사·관리자), `adminMiddleware` 중 하나를 붙인다. 라우트의 `beforeLoad` 는 화면 이동용일 뿐 보안 경계가 아니다.
- 공지·수행평가·시험은 `src/features/posts/` 의 한 구조(`post` + `post_target` + `exam_entry` + `attachment`)를 쓴다. 새 종류의 글은 `kind` 를 늘리고 `schema.ts` 의 입력 검증에 추가한다.
- 글의 수정·삭제 권한은 `canEditPost`(작성자 또는 관리자)로 서버에서 검사한다.
- 업로드 파일은 `attachments.server.ts` 를 거쳐 무작위 이름으로 저장하고, 내려받기는 항상 `attachmentHeaders` 로 응답한다. 사용자가 준 파일 이름을 경로에 쓰지 않는다.
- 사용자가 쓴 본문은 일반 텍스트로만 그린다(`linkify`). HTML로 넣지 않는다.
- 화면 문자열은 `messages/ko.json`, `messages/en.json` 에 같은 키로 추가하고 `m.키()` 로 쓴다. 급식, 과목, 일정 이름은 NEIS 원문을 그대로 보여준다.
- 날짜는 `src/lib/date.ts` 의 `YYYY-MM-DD` 문자열 함수로 다루고, "오늘"은 항상 `todayKst()` 로 구한다.
- NEIS 호출은 `src/features/neis/` 의 `loadX` 함수(캐시 포함)를 거친다.
- 메뉴는 `src/components/layout/nav.ts` 에 추가한다.

## 디자인

- 중립색은 그래파이트, 강조색은 칠판 녹색 하나(`brand`, `primary`). 강조색은 주요 버튼, 포커스, "지금" 표시(`NowTag`, 오늘 열의 윗선)에만 쓴다.
- 글꼴 굵기는 400, 500. 숫자, 날짜, 교시는 `font-mono tabular-nums`.
- 간격은 4px 배수, 컨트롤 모서리 8px, 카드 12px. 아이콘은 lucide 18px, 선 굵기 1.5.
- 이모지, 그라디언트, 반복 애니메이션, `transition-all` 을 쓰지 않는다.
