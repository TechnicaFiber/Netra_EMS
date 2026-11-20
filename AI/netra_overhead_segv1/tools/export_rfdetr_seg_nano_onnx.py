"""Export RF-DETR-Seg NANO -> ONNX for DeepStream with a chosen FIXED BATCH (16 Nov 2026), for more cameras.
Same as export_rfdetr_seg_n.py (batch 4), only the batch changes:
native input 312x312 -> ONE output "output" = (B, 100, 6 + 78*78) = (B, 100, 6090):
x1 y1 x2 y2 score class + the query's mask (quarter canvas). Read by libnvdsparse_rfdetr_seg_mask.so (mask counting).
Runs on the CPU in ~/Desktop/export_env. Does NOT touch any existing file; refuses to overwrite.
Usage:  ~/Desktop/export_env/bin/python export_rfdetr_seg_n_batch.py 6
"""
import os, sys
if len(sys.argv) != 2 or not sys.argv[1].isdigit():
    sys.exit("usage: export_rfdetr_seg_n_batch.py <batch>   e.g. 6")
B = int(sys.argv[1])
V4 = os.path.expanduser("~/Desktop/ai-video-layer-v4_overhead")
DIR = f"{V4}/models/rfdetr_seg_n_2026-11-12"
PT = f"{DIR}/weights/rf-detr-seg-nano.pt"
OUT = f"{DIR}/rfdetr_seg_n_ds_b{B}.onnx"
if os.path.exists(OUT):
    sys.exit(f"STOP: {OUT} already exists - not overwriting.")
if not os.path.exists(PT):
    sys.exit(f"STOP: weights not found: {PT}")
from libreyolo import LibreYOLO
print("Loading", PT)
model = LibreYOLO(PT, device="cpu")
print("Exporting for DeepStream (CPU, 1-3 minutes) ...")
os.chdir(DIR)
path = model.export(format="onnx", output_path=OUT, imgsz=312, batch=B, dynamic=False,
                    simplify=True, half=False, device="cpu", deepstream=True)
import onnx
g = onnx.load(path).graph
dims = lambda v: [d.dim_value or d.dim_param for d in v.type.tensor_type.shape.dim]
ins = [(i.name, dims(i)) for i in g.input]
outs = [(o.name, dims(o)) for o in g.output]
print(f"\nfile    : {path} ({os.path.getsize(path) / 1e6:.1f} MB)")
print("inputs  :", ins)
print("outputs :", outs)
ok = ins == [("input", [B, 3, 312, 312])] and outs == [("output", [B, 100, 6090])]
print("\nRESULT:", "OK - format matches the RF-DETR mask reader" if ok else "DIFFERENT format - send this output to Claude")
