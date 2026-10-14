# Built on the Mac (see deployment/deploy.py); .dockerignore limits the context to dist/ and the lockfile.
# The image holds no family content: drawings and voices live in the Pi's data folder (decision 80).
# Whether to publish it to a registry is not decided.
FROM node:26.11.1-trixie-slim AS modules
WORKDIR /app
COPY package.json yarn.lock ./
# Only runtime dependencies: the Stream Deck and MIDI libraries, whose native addons ship prebuilt for linux-arm64.
RUN npx --yes yarn@1.22.22 install --production --frozen-lockfile --ignore-scripts --non-interactive && rm -rf /root/.npm /usr/local/share/.cache

# Speech: Piper speaks Dutch and English offline, whisper.cpp recognises both. Every download is pinned and checked.
FROM debian:trixie-slim AS voice
RUN apt-get update && apt-get install --yes --no-install-recommends ca-certificates curl git cmake make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /opt
RUN curl -fsSL -o piper.tgz https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_aarch64.tar.gz \
 && echo "fea0fd2d87c54dbc7078d0f878289f404bd4d6eea6e7444a77835d1537ab88eb  piper.tgz" | sha256sum -c - \
 && tar xzf piper.tgz && rm piper.tgz
ARG VOICES=https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/nl/nl_NL/alex/medium
RUN mkdir -p /opt/piper-voices && cd /opt/piper-voices \
 && curl -fsSL -o nl_NL-alex-medium.onnx "$VOICES/nl_NL-alex-medium.onnx" \
 && curl -fsSL -o nl_NL-alex-medium.onnx.json "$VOICES/nl_NL-alex-medium.onnx.json" \
 && printf '%s\n' "22f0497c4d895a09fbc6a469459aa8954ea0955d3c6e19dbcc2e23acbb93e30b  nl_NL-alex-medium.onnx" \
    "9ea643871742c038511b6aaf20e6fc098a78a11968122d2f6ca3e50403423f95  nl_NL-alex-medium.onnx.json" | sha256sum -c -
ARG VOICES_EN=https://huggingface.co/rhasspy/piper-voices/resolve/c10ece1aade47bb51c153c893d14e5bf8e5b7117/en/en_GB/alba/medium
RUN cd /opt/piper-voices \
 && curl -fsSL -o en_GB-alba-medium.onnx "$VOICES_EN/en_GB-alba-medium.onnx" \
 && curl -fsSL -o en_GB-alba-medium.onnx.json "$VOICES_EN/en_GB-alba-medium.onnx.json" \
 && printf '%s\n' "401369c4a81d09fdd86c32c5c864440811dbdcc66466cde2d64f7133a66ad03b  en_GB-alba-medium.onnx" \
    "aa965a2f02ecced632c2694e1fc72bbff6d65f265fab567ca945918c73dd89f4  en_GB-alba-medium.onnx.json" | sha256sum -c -
# Built for the Pi 5's Cortex-A76 rather than the Mac's own CPU, whose extra instructions the Pi lacks.
RUN git clone --depth 1 --branch v1.9.4 https://github.com/ggml-org/whisper.cpp /opt/whisper.cpp-src \
 && cmake -S /opt/whisper.cpp-src -B /opt/whisper.cpp-src/build -DCMAKE_BUILD_TYPE=Release -DBUILD_SHARED_LIBS=OFF \
    -DGGML_NATIVE=OFF -DGGML_CPU_ARM_ARCH=armv8.2-a+dotprod+fp16 -DGGML_OPENMP=OFF -DWHISPER_BUILD_TESTS=OFF -DWHISPER_BUILD_EXAMPLES=ON \
 && cmake --build /opt/whisper.cpp-src/build --target whisper-cli -j \
 && mkdir -p /opt/whisper && cp /opt/whisper.cpp-src/build/bin/whisper-cli /opt/whisper/ && rm -rf /opt/whisper.cpp-src
RUN curl -fsSL -o /opt/whisper/ggml-base-q5_1.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/5359861c739e955e79d9a303bcbc70fb988958b1/ggml-base-q5_1.bin \
 && echo "422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898  /opt/whisper/ggml-base-q5_1.bin" | sha256sum -c -

FROM node:26.11.1-trixie-slim
# node-hid's prebuilt Linux addon links against libusb and libudev, and the MIDI addon against ALSA's libasound,
# which the slim image leaves out.
RUN apt-get update && apt-get install --yes --no-install-recommends libusb-1.0-0 libudev1 libasound2t64 && rm -rf /var/lib/apt/lists/*
COPY --from=voice /opt/piper /opt/piper
COPY --from=voice /opt/piper-voices /opt/piper-voices
COPY --from=voice /opt/whisper /opt/whisper
WORKDIR /app
COPY --from=modules /app/node_modules ./node_modules
COPY package.json ./
COPY dist ./dist
ARG RELEASE
ENV PORT=8080 NODE_ENV=production RELEASE=${RELEASE} \
    PIPER_BIN=/opt/piper/piper PIPER_VOICE=/opt/piper-voices/nl_NL-alex-medium.onnx PIPER_VOICE_EN=/opt/piper-voices/en_GB-alba-medium.onnx \
    WHISPER_BIN=/opt/whisper/whisper-cli WHISPER_MODEL=/opt/whisper/ggml-base-q5_1.bin
USER node
EXPOSE 8080 8443
CMD ["node", "dist/server/main.js"]
