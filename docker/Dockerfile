# Built on the Mac from dist/ only (see scripts/pi/deploy.py); family art inside stays on the Mac and the Pi.
# Never push this image to a registry.
FROM node:26.11.1-trixie-slim
WORKDIR /app
COPY --chown=root:root . ./dist/
USER node
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
CMD ["node", "dist/server/main.js"]
