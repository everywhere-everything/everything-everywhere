# Built on the Mac (see scripts/pi/deploy.py); .dockerignore limits the context to dist/ and the lockfile.
# dist/ holds family art and voices: never push this image to a registry.
FROM node:26.11.1-trixie-slim AS modules
WORKDIR /app
COPY package.json yarn.lock ./
# Only runtime dependencies: the Stream Deck library and its native HID addon, which ships prebuilt for linux-arm64.
RUN npx --yes yarn@1.22.22 install --production --frozen-lockfile --ignore-scripts --non-interactive && rm -rf /root/.npm /usr/local/share/.cache

FROM node:26.11.1-trixie-slim
# node-hid's prebuilt Linux addon links against libusb and libudev, which the slim image leaves out.
RUN apt-get update && apt-get install --yes --no-install-recommends libusb-1.0-0 libudev1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=modules /app/node_modules ./node_modules
COPY package.json ./
COPY dist ./dist
ARG RELEASE
ENV PORT=8080 NODE_ENV=production RELEASE=${RELEASE}
USER node
EXPOSE 8080
CMD ["node", "dist/server/main.js"]
