FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f
WORKDIR /app
LABEL org.opencontainers.image.source="https://github.com/monzncarlos-droid/cm-hosting-client-e2e-20261201"
COPY server.mjs ./server.mjs
ENV NODE_ENV=production PORT=3000 DATA_DIR=/data
USER 65532:65532
EXPOSE 3000
CMD ["node","server.mjs"]
