# patch_docker_jetpack.py (1 Dec 2026): Dockerfile base -> l4t-jetpack + DeepStream .deb; compose gets the "debs" build context.
import hashlib, shutil, sys, os
os.chdir(os.path.expanduser("~/Desktop/netra_overhead_versionB"))
md5 = lambda p: hashlib.md5(open(p, "rb").read()).hexdigest()
D, C = "docker/Dockerfile", "docker/docker-compose.yml"
if md5(D) != "e3329eb4" + md5(D)[8:] or not md5(D).startswith("e3329eb4"): sys.exit("Dockerfile md5 not e3329eb4")
if not md5(C).startswith("b3e01241"): sys.exit("compose md5 not b3e01241")
for p in (D, C):
    b = p + ".bak_2026-12-01_before_JETPACK"
    if os.path.exists(b): sys.exit("backup exists " + b)
    shutil.copy2(p, b)
shutil.copy("/tmp/Dockerfile.jetpack", D)
s = open(C).read()
a = "      dockerfile: docker/Dockerfile\n"
if s.count(a) != 1: sys.exit("compose text not found")
s = s.replace(a, a + "      additional_contexts:\n        debs: /home/nvidia                     # DeepStream 7.1 .deb (deepstream-7.1_7.1.0-1_arm64.deb), read at build time only\n")
open(C, "w").write(s)
print("Dockerfile e3329eb4 ->", md5(D)[:8], "| compose b3e01241 ->", md5(C)[:8], "| backups *.bak_2026-12-01_before_JETPACK")
