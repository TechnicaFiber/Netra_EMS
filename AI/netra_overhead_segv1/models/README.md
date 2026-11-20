# Models (not stored in git)

Put these files into `models/rfdetr_seg_nano/`:

| File | Size | What |
|---|---|---|
| `rfdetr_seg_n_ds_b4.onnx` | ~123 MB | RF-DETR-Seg nano, input 312×312, **fixed batch 4** (4 cameras) |
| `rfdetr_seg_n_ds_b6.onnx` | ~118 MB | the same, **fixed batch 6** (6 cameras) |
| `*.onnx_b4_gpu0_fp16.engine` / `*_b6_*` | | TensorRT engines. They are built automatically on the first start (3–5 min), and only work on the same GPU + TensorRT version |

## Where they come from
- **Weights:** `rf-detr-seg-nano.pt` (RF-DETR-Seg nano, COCO, Apache-2.0). It is downloaded from `storage.googleapis.com/rfdetr/rf-detr-seg-n-ft.pth`, 134,545,398 bytes, md5 99954977…
- **Export:** LibreYOLO 1.5.0 (Apache-2.0), run on the CPU (`tools/export_rfdetr_seg_nano_onnx.py <batch>`). The export settings are `format="onnx", imgsz=312, batch=B, dynamic=False, simplify=True, half=False, deepstream=True`.
- **Output:** one tensor `output` = (B, 100, 6090), which is x1 y1 x2 y2 score class + the 78×78 mask of each query.
- **Person class:** COCO category 1.

On the test Jetson, the files are in `~/Desktop/ai-video-layer-v4_overhead/models/rfdetr_seg_n_2026-11-12/`.

For the team, keep the ONNX files in a release asset, Git LFS or a shared drive, not in the normal git history.
