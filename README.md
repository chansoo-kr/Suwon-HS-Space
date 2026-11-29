# Suwon HS Space

수원고등학교의 시간표, 급식, 학사일정과 교사가 올리는 공지, 수행평가, 시험 일정을 한곳에서 보는 웹사이트입니다. 동아리 목록은 이후에 추가할 예정입니다.

## 구성

| 영역 | 사용 기술 |
| --- | --- |
| 프레임워크 | TanStack Start (React, SSR, 서버 함수), TanStack Router, TanStack Query |
| UI | shadcn/ui, Tailwind CSS 4, Pretendard, Geist Mono |
| 로그인 | Better Auth (Google, Discord) |
| DB | PostgreSQL, Drizzle ORM |
| 학교 데이터 | [NEIS 교육정보 개방 포털](https://open.neis.go.kr) API |
| 다국어 | Paraglide JS (한국어, 영어) |
| 배포 | Docker Compose, GitHub Actions self-hosted runner |

외부 서비스는 NEIS와 OAuth 제공자(Google, Discord)뿐이고, 나머지는 한 서버에서 실행됩니다.

## 시작하기

Node 24와 pnpm 12가 필요합니다.

```bash
pnpm install
cp .env.example .env
pnpm dev
```

`http://localhost:3000` 에서 열립니다. `.env` 가 비어 있어도 공개 화면은 뜹니다.

| 환경변수 | 용도 | 없을 때 |
| --- | --- | --- |
| `SITE_URL` | 사이트 주소. OAuth 콜백 주소의 기준 | `http://localhost:3000` 사용 |
| `NEIS_API_KEY` | NEIS API 인증키 | 요청당 5건만 조회됨 |
| `DATABASE_URL` | PostgreSQL 접속 주소 | 로그인 기능 꺼짐 |
| `BETTER_AUTH_SECRET` | 세션 서명용 비밀 값 (32자 이상) | 로그인 기능 꺼짐 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google 로그인 | Google 버튼 숨김 |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Discord 로그인 | Discord 버튼 숨김 |
| `ADMIN_EMAILS` | 관리자로 지정할 이메일 (쉼표로 구분) | 관리자 없음 |
| `POSTGRES_PASSWORD` | Docker Compose의 DB 비밀번호 | Compose 실행 불가 |
| `UPLOAD_DIR` | 첨부파일 저장 폴더 | `.data/uploads` 사용 (Compose에서는 자동 설정) |
| `APP_DOMAIN` | Traefik이 이 앱으로 보낼 도메인 (예: `space.example.kr`) | Compose 실행 불가 |
| `TRAEFIK_NETWORK` | Traefik이 연결된 Docker 네트워크 이름 | Compose 실행 불가 |

모든 값은 서버에서만 읽습니다. 브라우저로 전달되는 키는 없습니다.

`BETTER_AUTH_SECRET` 은 `openssl rand -base64 32` 로 만듭니다. `POSTGRES_PASSWORD` 는 접속 주소에 그대로 들어가므로 영문과 숫자만 쓰세요.

로컬에서 로그인까지 써 보려면 PostgreSQL이 필요합니다. Docker가 있으면 `docker compose up -d db` 로 DB만 띄우고 `DATABASE_URL=postgres://shs:<비밀번호>@localhost:5432/shs` 로 연결할 수 있습니다(이 경우 `compose.yaml` 의 `db` 에 `ports: ["127.0.0.1:5432:5432"]` 를 추가).

## 명령

| 명령 | 설명 |
| --- | --- |
| `pnpm dev` | 개발 서버 |
| `pnpm build` / `pnpm start` | 프로덕션 빌드와 실행 |
| `pnpm typecheck` | 메시지 컴파일, 라우트 생성, 타입 검사 |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest 단위 테스트 (DB 테스트는 내장 PGlite 사용) |
| `pnpm db:generate` | 스키마 변경으로부터 마이그레이션 SQL 생성 |

## DB

- 스키마는 `src/lib/db/schema.ts`, 마이그레이션은 `drizzle/` 에 있습니다.
- 스키마를 바꾸면 `pnpm db:generate` 로 SQL 파일을 만들어 함께 커밋합니다.
- 마이그레이션은 서버가 DB에 처음 연결할 때 자동으로 적용됩니다. 실패하면 `/api/health` 가 503을 반환해 배포가 멈춥니다.
- `user`, `session`, `account`, `verification` 테이블은 Better Auth가 쓰는 구조입니다. Better Auth를 올릴 때는 `pnpm dlx auth@latest generate` 결과와 비교하세요.

## 로그인 설정

1. [Google Cloud Console](https://console.cloud.google.com/apis/credentials) 에서 OAuth 클라이언트를 만들고 승인된 리디렉션 URI에 `<SITE_URL>/api/auth/callback/google` 을 등록합니다.
2. [Discord Developer Portal](https://discord.com/developers/applications) 에서 애플리케이션을 만들고 OAuth2 Redirects에 `<SITE_URL>/api/auth/callback/discord` 를 등록합니다.
3. 발급받은 ID와 시크릿을 환경변수에 넣습니다. 한쪽만 넣으면 그 제공자만 켜집니다.
4. `ADMIN_EMAILS` 에 본인 이메일을 넣고 로그인하면 관리자가 됩니다. 이메일이 인증된 계정만 해당됩니다.

이메일이 없는 Discord 계정(전화번호로만 가입한 계정)도 로그인할 수 있습니다. 이 경우 DB에는 `<Discord ID>@discord.placeholder.invalid` 형태의 자리표시 주소가 저장되고 화면에는 이메일이 표시되지 않습니다. 이런 계정은 `ADMIN_EMAILS` 로 관리자가 될 수 없습니다.

## 권한

| 역할 | 얻는 방법 | 할 수 있는 일 |
| --- | --- | --- |
| 학생 | 로그인 | 학년과 반, 이름 저장 |
| 교사 | EPKI 인증서 인증, 또는 관리자 지정 | 공지·수행평가·시험 일정 작성, 자기 글 수정·삭제 |
| 관리자 | `ADMIN_EMAILS` | 교사가 하는 일 전부, 모든 글 수정·삭제, 교사 지정·해제 |

역할은 `user.role` 에 있습니다. DB 접근은 모두 서버 함수를 거치고, 서버 함수가 세션과 역할을 확인합니다. 사용자가 역할을 직접 바꿀 수 있는 경로는 없습니다.

관리자는 `/admin/teachers` 에서 이름이나 이메일로 사용자를 찾아 교사로 지정할 수 있습니다. 한 번 이상 로그인한 계정만 찾을 수 있습니다.

## 공지 · 수행평가 · 시험

| 종류 | 대상 | 종류별 항목 | 보는 곳 |
| --- | --- | --- | --- |
| 공지 | 학년 전체(여러 학년 가능) 또는 반 여러 개 | 없음 | `/notices` |
| 수행평가 | 반 여러 개 | 과목, 평가일 | `/assessments` (평가일순) |
| 시험 | 학년 1개 전체 | 시험 종류, 시간표(날짜·교시·과목·범위) | `/exams` (표) |

- 열람은 로그인 없이 누구나 가능하고, 화면에서 고른 학년·반에 해당하는 글만 보입니다. 개인정보가 담긴 내용은 올리지 마세요.
- 작성은 교사와 관리자만, 수정·삭제는 작성자 본인과 관리자만 할 수 있습니다. 이 검사는 서버에서 합니다.
- 본문은 일반 텍스트입니다. 줄바꿈이 유지되고 `http`, `https` 주소만 링크가 됩니다.
- 세 종류 모두 한 구조(`post`, `post_target`, `exam_entry`, `attachment` 테이블)를 쓰고, 코드는 `src/features/posts/` 에 있습니다.
- 오늘 화면에 최근 공지, 2주 안의 수행평가, 다가오는 시험의 D-day가 나옵니다.
- 이 화면들은 `robots.txt` 와 `noindex` 로 검색엔진 수집을 막았습니다.

### 첨부파일

- 글당 5개, 파일당 10MB. 허용 확장자는 `pdf, hwp, hwpx, docx, pptx, xlsx, png, jpg, jpeg, zip` 입니다. 바꾸려면 `src/features/posts/schema.ts` 를 고칩니다.
- 파일은 `UPLOAD_DIR`(기본 `.data/uploads`, 컨테이너에서는 `/data/uploads`)에 무작위 이름으로 저장하고, 원래 이름은 DB에만 둡니다.
- 내려받기 주소는 `/api/files/<id>` 이고 항상 내려받기로 응답합니다(브라우저에서 바로 열리지 않음).
- 글을 지우거나 첨부를 빼면 디스크의 파일도 지웁니다.

## EPKI 교사 인증

로그인한 사용자가 설정 → 교사 인증에서 교육부 행정전자서명(EPKI) 서명용 인증서와 개인키 파일을 선택하고 비밀번호를 입력합니다.

1. 서버가 5분 동안 유효한 일회용 챌린지를 발급합니다.
2. 브라우저가 개인키를 메모리에서 복호화해 챌린지에 서명합니다. 개인키와 비밀번호는 서버로 전송되지 않습니다.
3. 서버가 서명, 인증서 체인(GPKIRootCA1 → 교육부 CA134100031), 유효기간, 개인용 정책 OID, 폐지 여부(CRL)를 확인합니다.
4. 통과하면 역할을 교사로 바꾸고 인증서 지문, 일련번호, 소유자 이름, 소속, 만료일을 기록합니다. 인증서 원본은 저장하지 않습니다.

알아 둘 점:

- 이 인증은 교육기관 소속임을 확인합니다. 수원고 재직 여부는 인증서로 알 수 없으므로 관리자가 `/admin/teachers` 에서 목록을 확인하고 필요하면 권한을 회수합니다.
- 이 사이트는 EPKI 등록 이용기관이 아닙니다. 운영 전에 학교 정보 담당자에게 사용 가능 여부를 확인하세요.
- 구현은 공개 규격(RFC 4269 SEED, PKCS#8, KISA 키 유도 방식)과 자체 생성한 테스트 인증서로 검증했습니다. 실제 EPKI 인증서로는 아직 시험하지 못했으므로, 운영 전에 실제 인증서로 한 번 확인해야 합니다.
- 한 인증서는 한 계정에만 쓸 수 있고, 권한이 회수된 계정은 다시 인증할 수 없습니다.
- 폐지 목록 서버에 접속하지 못하면 인증을 거부합니다.

신뢰하는 CA 인증서는 [교육부 행정전자서명인증센터 자료실](https://www.epki.go.kr/sub/info.do?m=0403&s=epki)에서 받은 파일이며 `src/features/epki/trust/` 에 있고, 코드에 SHA-256 지문을 고정해 두었습니다. 테스트용 인증서는 `src/features/epki/__fixtures__/generate.sh` 로 다시 만들 수 있습니다.

## 배포

배포는 수동입니다. GitHub의 Actions → Deploy → Run workflow 에서 `main` 브랜치로 실행하면 타입 검사, 린트, 테스트를 거친 뒤 self-hosted runner에서 `docker compose up -d --build --wait` 로 앱과 DB를 올립니다.

준비할 것:

- Docker와 Docker Compose가 설치된 Linux 서버에 self-hosted runner 등록
- 저장소 Secrets: `NEIS_API_KEY`, `POSTGRES_PASSWORD`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET`
- 저장소 Variables: `SITE_URL` (예: `https://space.example.kr`), `APP_DOMAIN` (예: `space.example.kr`), `TRAEFIK_NETWORK`, `ADMIN_EMAILS`
- 서버에서 실행 중인 Traefik (Docker provider, `websecure` 엔트리포인트)과 그 네트워크

앱과 DB 모두 호스트 포트를 열지 않습니다. Traefik이 `TRAEFIK_NETWORK` 네트워크를 통해 `APP_DOMAIN` 요청을 앱 컨테이너의 3000번 포트로 보냅니다. `SITE_URL` 은 `https://<APP_DOMAIN>` 과 같아야 합니다. 상태 확인 주소는 `/api/health` 입니다.

`POSTGRES_PASSWORD` 는 DB를 처음 만들 때만 적용됩니다. 나중에 바꾸려면 DB 안에서도 비밀번호를 바꿔야 합니다.

### 백업

DB 데이터는 Docker 볼륨 `db-data` 에 있습니다. 백업은 직접 챙겨야 합니다.

```bash
docker compose exec db pg_dump -U shs shs > backup.sql
docker compose exec -T db psql -U shs shs < backup.sql
```

첫 줄이 백업, 둘째 줄이 복원입니다. `docker compose down -v` 는 볼륨까지 지우므로 쓰지 마세요.

첨부파일은 볼륨 `uploads` 에 있습니다. DB와 같은 시점에 함께 백업해야 글과 파일이 맞습니다.

```bash
docker compose cp app:/data/uploads ./uploads-backup
```

## 폴더 구조

```
src/
  routes/               페이지와 서버 라우트 (api/auth/$ 는 Better Auth 핸들러)
  features/
    neis/               NEIS 호출, 캐시, 파서, 급식 표시
    auth/               로그인, 세션, 권한 미들웨어
    profile/            학년과 반, 이름
    epki/               교사 인증 (browser/ 는 브라우저 전용 암호 코드)
    teachers/           관리자용 교사 목록, 지정, 해제
    posts/              공지·수행평가·시험, 첨부파일
  components/layout/    앱 셸, 메뉴, 테마, 언어
  components/ui/        shadcn 컴포넌트
  lib/                  환경변수, 날짜, 학교 코드, 인증 설정
  lib/db/               Drizzle 스키마와 DB 연결
messages/               ko.json, en.json
drizzle/                DB 마이그레이션
```

새 기능은 `src/features/<이름>/` 과 라우트 파일, 필요하면 스키마 변경과 마이그레이션으로 추가하고 `src/components/layout/nav.ts` 에 메뉴를 넣습니다.

## 데이터와 제한

- 학교 코드는 `src/lib/school.ts` 에 있습니다 (경기도교육청 `J10`, 수원고등학교 `7530174`).
- NEIS 응답은 서버 메모리에 캐시합니다 (급식과 시간표 1시간, 학사일정과 반 목록 12시간). NEIS가 응답하지 않으면 직전 값을 보여줍니다.
- DB에 연결하지 못해도 시간표, 급식, 학사일정은 계속 보입니다. 로그인과 공지·수행평가·시험만 꺼집니다.
- 글의 대상 반 목록은 NEIS의 학급 정보에서 옵니다. NEIS 인증키가 없으면 일부 반만 나옵니다.
- 시간표는 학급 기준입니다. 선택과목 이동수업은 학생마다 다를 수 있습니다.
- 날짜는 모두 한국 시간 기준입니다.
