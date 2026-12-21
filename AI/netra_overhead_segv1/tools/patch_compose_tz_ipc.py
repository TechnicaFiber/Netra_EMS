# patch_compose_tz_ipc.py (1 Dec 2026): India time zone + shared memory for the RESET button window.
import hashlib, shutil, sys, os
os.chdir(os.path.expanduser("~/Desktop/netra_overhead_versionB"))
p = "docker/docker-compose.yml"; md5 = lambda: hashlib.md5(open(p, "rb").read()).hexdigest()
before = md5()
if not before.startswith("ac8ba96a"): sys.exit("compose md5 is " + before[:8] + ", expected ac8ba96a")
s = open(p).read()
R = [("    runtime: nvidia\n", "    runtime: nvidia\n    ipc: host                        # X11 shared memory for the RESET COUNTS window (GTK)\n"),
     ("      - NETRA_WS_PORT=8600\n", "      - NETRA_WS_PORT=8600\n      - TZ=Asia/Kolkata                # India time for the screen clock and result folder names\n"),
     ("      - /tmp/.X11-unix:/tmp/.X11-unix\n", "      - /tmp/.X11-unix:/tmp/.X11-unix\n      - /etc/localtime:/etc/localtime:ro                        # same clock/time zone as the Jetson\n")]
for a, b in R:
    if s.count(a) != 1: sys.exit("not found once: " + a.strip())
    s = s.replace(a, b)
b = p + ".bak_2026-12-01_before_TZ_IPC"
if os.path.exists(b): sys.exit("backup exists")
shutil.copy2(p, b); open(p, "w").write(s)
print("compose", before[:8], "->", md5()[:8], "backup", b)
