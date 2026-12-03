# Docker(Compose) 배포와 롤백

systemd `toss-dashboard` 서비스를 Docker Compose 서비스로 바꾸는 방법입니다. 앱 코드는 그대로이고 실행 방식만 바뀝니다. 실제 IP·호스트명은 레포에 넣지 않고 레포 밖의 환경 파일(`~/.config/toss-dashboard.env`)에만 둡니다.

## 구성

- `Dockerfile`: `node:24-bookworm-slim` 멀티스테이지(arm64/amd64 공용). 빌드 단계에서 `TOSS_MOCK=1 npm run build`만 실행하고, 런타임 이미지에는 `.output`(약 3.5MB)만 들어갑니다. 비밀 값·데이터·환경 파일은 이미지에 없습니다(`.dockerignore`로 차단).
- `docker-compose.yml`: `restart: unless-stopped`, `env_file`, `~/invest` 디렉터리 bind mount(`/data`, 읽기·쓰기), `/api/health` 헬스체크, 읽기 전용 루트·`cap_drop: ALL`·`no-new-privileges`, 메모리 768M·CPU 1(systemd 유닛과 같은 상한).
- 네트워크는 `network_mode: host`입니다. 앱이 `HOST=<tailscale-ip>`에만 바인드하고(0.0.0.0은 앱이 시작을 거부), Host 허용 목록, `:8793` 리포트 API 접근이 systemd 때와 똑같이 동작합니다. 포트 매핑은 쓰지 않습니다.
- 컨테이너는 호스트 서비스 계정과 같은 `uid:gid`로 실행합니다(`APP_UID`, `APP_GID`). 그래야 `~/invest`의 mode 600 파일(토큰·계좌 캐시·장부)을 읽고, 새로 만드는 파일의 소유자도 같습니다.

## 파일 락

토큰 갱신·장부·거래 캐시는 `withFileLock`(`O_EXCL`로 만드는 `*.lock` 파일)을 씁니다. 락 파일은 `~/invest`(bind mount) 안에 생기므로 호스트와 컨테이너가 같은 파일을 봅니다. 디렉터리를 통째로 마운트해야 락 생성과 원자적 교체(rename)가 됩니다. 파일 단위 마운트는 쓰지 마세요.

- 락 파일에 호스트명·pid가 기록됩니다. 호스트 프로세스와 컨테이너는 호스트명이 달라 서로의 pid 생존 여부를 확인하지 않고, 락이 30초 넘게 갱신되지 않아야 회수합니다(안전한 쪽). 다만 호스트 서비스와 컨테이너를 **동시에 띄우지 않습니다**(전환 절차에서 먼저 한쪽을 멈춥니다).
- 기존 `toss.py`는 이 락을 쓰지 않습니다(README 참고). 이 점은 systemd 때와 같습니다.

## 사전 확인(GX10)

```bash
docker --version && docker compose version
id -u; id -g                    # 서비스 계정 uid/gid
systemctl is-enabled docker     # 재부팅 후에도 컨테이너가 올라오려면 enabled
```

## systemd → compose 전환

```bash
cd ~/apps/toss-portfolio-dashboard
export APP_UID=$(id -u) APP_GID=$(id -g)

# 1) 서비스를 멈추지 않고 이미지부터 빌드(포트를 쓰지 않음)
docker compose build

# 2) 기존 서비스 중지·비활성화 후 컨테이너 시작
systemctl --user disable --now toss-dashboard
docker compose up -d

# 3) 확인
docker compose ps                       # STATUS가 healthy
curl -fsS http://<tailscale-ip>:8790/api/health
docker compose logs --tail 50
ls -ln ~/invest                         # 새 파일의 uid:gid가 서비스 계정과 같은지
```

`APP_UID`/`APP_GID`를 매번 export하기 싫으면 `~/.config/toss-dashboard.env`가 아닌 compose 옆의 `.env`(gitignore 대상)에 적어도 됩니다. 환경 파일 위치나 데이터 위치가 기본값(`~/.config/toss-dashboard.env`, `~/invest`)과 다르면 `TOSS_ENV_FILE`, `INVEST_DIR`로 지정합니다.

환경 파일의 `TOSS_*_PATH`, `PORTFOLIO_LEDGER_PATH`는 compose가 컨테이너 경로(`/data/...`)로 덮어씁니다. 환경 파일은 그대로 두면 롤백이 쉽습니다.

## 롤백(compose → systemd)

```bash
cd ~/apps/toss-portfolio-dashboard
docker compose down
systemctl --user enable --now toss-dashboard
curl -fsS http://<tailscale-ip>:8790/api/health
```

systemd 유닛·빌드 결과(`.output`)·환경 파일을 건드리지 않았으므로 즉시 되돌아갑니다. 전환 후 일정 기간은 `~/apps/.../.output`을 지우지 마세요.

## 업데이트

```bash
git pull && docker compose build && docker compose up -d
```

이전 이미지로 돌아가려면 이전 커밋에서 다시 빌드하거나, 빌드 전에 `docker tag toss-dashboard:local toss-dashboard:prev`로 태그를 남겨 두세요.
