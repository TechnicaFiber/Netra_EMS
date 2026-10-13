#!/usr/bin/env python3
"""
patch_rtsp_tcp.py -- receive camera video over TCP (no lost packets) instead of UDP.

Why: when many people move, the cameras send much bigger video frames. Over Wi-Fi + UDP
some packets arrive late or get lost; we also DROP packets later than 200 ms. Lost packets
= smeared / grey / frozen video -> people not detected -> missed counts.
With TCP every packet arrives (re-sent if needed); late packets are no longer thrown away.

  default            : TCP (new)
  --rtsp-udp         : old behaviour (UDP + drop late packets), to compare
Run from the project folder:   python3 tools/patch_rtsp_tcp.py
Backup: app/people_counter.py.bak-tcp     Undo: cp app/people_counter.py.bak-tcp app/people_counter.py
"""
import os, py_compile, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "app", "people_counter.py")
s = open(T).read()
if "PATCH_RTSP_TCP" in s:
    sys.exit("[tcp] already applied - nothing to do")

old = '''    if source.find_property("drop-on-latency") is not None:
        source.set_property("drop-on-latency", True)
'''
new = '''    use_udp = getattr(ARGS, "rtsp_udp", False)                    # PATCH_RTSP_TCP
    if not use_udp and source.find_property("protocols") is not None:
        source.set_property("protocols", 4)        # 4 = TCP: every packet arrives, none lost
    if source.find_property("drop-on-latency") is not None:
        source.set_property("drop-on-latency", use_udp)   # TCP: never throw late packets away
'''
if s.count(old) != 1:
    sys.exit("[tcp] source setup not found - file not changed")
s = s.replace(old, new)

a = '    p.add_argument("--no-display", action="store_true")\n'
if s.count(a) != 1:
    sys.exit("[tcp] option place not found - file not changed")
s = s.replace(a, a + '    p.add_argument("--rtsp-udp", action="store_true",\n'
                     '                   help="old camera transport (UDP, drop late packets); default is TCP")   # PATCH_RTSP_TCP\n')

shutil.copy2(T, T + ".bak-tcp")
tmp = T + ".new"
open(tmp, "w").write(s)
try:
    py_compile.compile(tmp, doraise=True)
except py_compile.PyCompileError as e:
    os.remove(tmp)
    sys.exit(f"[tcp] new file does not compile, nothing changed:\n{e}")
os.replace(tmp, T)
print(f"[tcp] OK  {T}   (backup: {T}.bak-tcp)")
print("[tcp] cameras now use TCP. Old way for comparison: add --rtsp-udp")
