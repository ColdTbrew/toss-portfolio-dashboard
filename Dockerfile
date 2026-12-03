# syntax=docker/dockerfile:1
# Node 24 LTS slim; multi-arch (arm64 / amd64) 공식 이미지를 사용합니다.
FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# 빌드는 mock 설정으로만 실행합니다(scripts/build-on-gx10.sh와 동일). 런타임 설정은 이미지에 넣지 않습니다.
RUN TOSS_MOCK=1 npm run build

FROM node:24-bookworm-slim AS runtime
ENV NODE_ENV=production PORT=8790 NODE_OPTIONS=--max-old-space-size=384
WORKDIR /app
# Nitro 출력은 자체 완결형이라 node_modules가 필요 없습니다.
COPY --from=build /app/.output ./.output
# 호스트 서비스 계정의 uid:gid는 compose의 `user:`로 지정합니다(이미지에 고정하지 않음).
USER node
EXPOSE 8790
CMD ["node", ".output/server/index.mjs"]
