FROM oven/bun:1

WORKDIR /app

COPY package.json bun.lock* ./
RUN bun install --frozen-lockfile

COPY . .
RUN bun run build && mkdir -p /app/var && chown -R bun:bun /app && chmod 0700 /app/var

ENV NODE_ENV=production
ENV BURROW_PORT=7780
ENV BURROW_HOST=0.0.0.0

EXPOSE 7780

VOLUME ["/app/var"]

USER bun

CMD ["sh", "-c", "mkdir -p /app/var && if [ ! -f /app/var/burrow.sqlite ]; then BURROW_FAMILY_CONFIG=/app/data/install.json bun run seed || exit 1; fi && exec bun server/index.ts"]
