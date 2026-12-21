# patch_docker_6cam.py (1 Dec 2026): Docker files -> 6 cameras, AI 10, own models copy, no auto-restart.
import hashlib, shutil, sys, os
os.chdir(os.path.expanduser("~/Desktop/netra_overhead_versionB"))
md5 = lambda p: hashlib.md5(open(p, "rb").read()).hexdigest()
EXP = {"docker/Dockerfile": "da504ac958044c3f7e54f470151f811b", "docker/docker-compose.yml": "6211158a0f7e974a15d602a3697ce580"}
for p, m in EXP.items():
    if md5(p) != m: sys.exit("md5 mismatch " + p)
OLD_CMD_D = r'''CMD ["--config", "configs/sites/overhead_4cams.json", \
     "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt", "--camera-ntp"]'''
NEW_CMD_D = r'''CMD ["--config", "configs/sites/overhead_6cams.json", \
     "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt", \
     "--ai-fps", "10", "--grid", "2x3", "--camera-ntp"]'''
R = {"docker/Dockerfile": [(OLD_CMD_D, NEW_CMD_D)],
     "docker/docker-compose.yml": [
        ("    restart: unless-stopped\n", '    restart: "no"                    # TESTING: no auto-start (would block the normal run.sh). Set unless-stopped when Docker replaces run.sh\n'),
        ("      - ../models:/app/models                                   # ONNX + TensorRT engine (engine built on first start)\n",
         "      - ../models_docker:/app/models                            # TESTING: own COPY of models/ so the container never overwrites the engine of the normal run\n"),
        ('''    command: ["--config", "configs/sites/overhead_4cams.json",
              "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b4.txt", "--camera-ntp"]''',
         '''    command: ["--config", "configs/sites/overhead_6cams.json",
              "--pgie-config", "configs/pgie/pgie_rfdetr_seg_nano_312_b6.txt",
              "--ai-fps", "10", "--grid", "2x3", "--camera-ntp", "--run-tag", "_docker"]''')]}
for p, reps in R.items():
    s = open(p).read()
    for a, b in reps:
        if s.count(a) != 1: sys.exit("text not found once in %s: %r" % (p, a[:50]))
        s = s.replace(a, b)
    bak = p + ".bak_2026-12-01_before_6CAM"
    if os.path.exists(bak): sys.exit("backup exists " + bak)
    shutil.copy2(p, bak)
    open(p, "w").write(s)
    print(p, "before", EXP[p][:8], "after", md5(p)[:8], "backup", bak)
