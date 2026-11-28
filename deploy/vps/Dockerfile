FROM node:24-bookworm-slim AS assets
WORKDIR /src
COPY index.html account.html login.html studio.css studio.js online.js voice-zh.js jobs.js history.js ./
COPY worker/build.mjs ./worker/
RUN node worker/build.mjs

FROM node:24-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY worker/accounts.mjs worker/pay.mjs worker/voice-policies.mjs worker/character.mjs worker/pages.mjs ./worker/
COPY deploy/vps/*.mjs deploy/vps/aivis-models.json deploy/vps/voicevox-versions.json ./deploy/vps/
COPY --from=assets /src/public ./public/
RUN install -d -o node -g node -m 0700 /data /data/tmp
USER node
EXPOSE 8787
CMD ["node", "deploy/vps/server.mjs"]
