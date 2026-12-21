# syntax=docker/dockerfile:1
# NETRA overhead counter, version B - container for NVIDIA Jetson (JetPack 6 / L4T R36, DeepStream 7.1).
# 1 Dec 2026: base changed from nvcr.io/nvidia/deepstream:7.1-triton-multiarch to l4t-jetpack + the DeepStream 7.1 .deb.
#   Reason: in the DeepStream image the hardware H.265 decoder (nvv4l2decoder) stalls on this Jetson (L4T R36.5.2);
#   in the plain l4t-base image it works. This mirrors how DeepStream is installed on the Jetson itself.
# Build (on the Jetson, from the repository root; the .deb is read from the "debs" build context, not copied):
#   docker compose -f docker/docker-compose.yml build
#   or: docker build -f docker/Dockerfile --build-context debs=/home/nvidia/docker_debs -t netra-overhead:B .
FROM nvcr.io/nvidia/l4t-jetpack:r36.4.0

ENV DEBIAN_FRONTEND=noninteractive PYTHONUNBUFFERED=1
# l4t-jetpack ships CUDA 12.6 / TensorRT 10.3 / VPI 3 as files, not as apt packages, so the DeepStream .deb is
# installed with dpkg --force-depends AFTER its Ubuntu dependencies. (The image's cached apt lists are broken -> rm.)
RUN --mount=type=bind,from=debs,source=deepstream-7.1_7.1.0-1_arm64.deb,target=/tmp/deepstream-7.1_7.1.0-1_arm64.deb \
    rm -rf /var/lib/apt/lists/* && apt-get update && apt-get install -y --no-install-recommends -o Dpkg::Options::=--force-confdef -o Dpkg::Options::=--force-confold \
        libcairo2 libglib2.0-0 libgstreamer1.0-0 libgstreamer1.0-dev libgstreamer-plugins-base1.0-0 \
        libgstreamer-plugins-base1.0-dev libpangocairo-1.0-0 libx11-6 libyaml-cpp-dev \
        gstreamer1.0-tools gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-plugins-bad \
        gstreamer1.0-plugins-ugly gstreamer1.0-libav gstreamer1.0-x gstreamer1.0-gl \
        libgstrtspserver-1.0-0 libjansson4 libssl3 \
        libpython3.10 python3-pip python3-gi python3-gst-1.0 gir1.2-gst-plugins-base-1.0 gir1.2-gtk-3.0 python3-numpy g++ make && \
    dpkg -i --force-depends /tmp/deepstream-7.1_7.1.0-1_arm64.deb && \
    rm -rf /var/lib/apt/lists/* && ldconfig

# DeepStream Python bindings 1.2.0 for DeepStream 7.1, Python 3.10, aarch64
ARG PYDS_WHL=https://github.com/NVIDIA-AI-IOT/deepstream_python_apps/releases/download/v1.2.0/pyds-1.2.0-cp310-cp310-linux_aarch64.whl
RUN pip3 install --no-cache-dir "${PYDS_WHL}"

WORKDIR /app
COPY requirements.txt .
RUN pip3 install --no-cache-dir -r requirements.txt

COPY . .
# the RF-DETR mask reader for nvinfer
RUN make -C parser

# models/ (ONNX + engine) and configs/secrets.json are mounted at run time (see docker-compose.yml)
ENTRYPOINT ["python3", "-m", "netra_overhead"]
# Cameras, rooms and counting lines come from NETRA (Crowd Counting page); the site JSON only gives the
# pipeline / display settings. The detector engine has a fixed batch of 6, so --pgie-batch 6 is needed when
# fewer than 6 cameras are counted. Run with --network host so 127.0.0.1:3000 is NETRA's backend.
CMD ["--netra-config", "http://127.0.0.1:3000/internal/crowd/ai-config", \
     "--config", "configs/sites/overhead_6cams.json", \
     "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt", "--pgie-batch", "6", \
     "--ai-fps", "10", "--grid", "2x3", "--camera-ntp"]
