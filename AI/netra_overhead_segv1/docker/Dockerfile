# NETRA overhead counter, version B - container for NVIDIA Jetson (JetPack 6 / L4T R36, DeepStream 7.1).
# STATUS: starting point for the Docker image - NOT built or tested yet (see README "Docker").
#
# Build (on the Jetson, from the repository root):
#   docker build -f docker/Dockerfile -t netra-overhead:B .
# Run: see docker/docker-compose.yml (needs --runtime nvidia, host network, the models folder and secrets.json).
FROM nvcr.io/nvidia/deepstream:7.1-triton-multiarch

ENV DEBIAN_FRONTEND=noninteractive PYTHONUNBUFFERED=1
RUN apt-get update && apt-get install -y --no-install-recommends \
        python3-pip python3-gi python3-gst-1.0 gir1.2-gst-plugins-base-1.0 gir1.2-gtk-3.0 \
        python3-numpy g++ make && \
    rm -rf /var/lib/apt/lists/*

# DeepStream Python bindings 1.2.0 for DeepStream 7.1, Python 3.10, aarch64   [CHECK the release asset name]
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
CMD ["--config", "configs/sites/overhead_4cams.json", \
     "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt", "--camera-ntp"]
