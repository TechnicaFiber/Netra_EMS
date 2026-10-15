#!/usr/bin/env python3
"""sntp_server.py -- tiny NTP time server for the cameras (no packages needed).
Answers NTP requests on UDP port 123 with the Jetson's own clock, so every camera
that uses this Jetson as its NTP server gets the SAME time.
Run as root (port 123):  sudo python3 sntp_server.py   [port]
"""
import socket, struct, sys, time

NTP_DELTA = 2208988800          # seconds from 1900-01-01 (NTP) to 1970-01-01 (Unix)

def ntp_ts(t):
    sec = int(t) + NTP_DELTA
    frac = int((t - int(t)) * (1 << 32)) & 0xFFFFFFFF
    return sec, frac

def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 123
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("0.0.0.0", port))
    print(f"[sntp] serving the Jetson clock on UDP {port}", flush=True)
    while True:
        data, addr = s.recvfrom(1024)
        recv = time.time()
        if len(data) < 48:
            continue
        vn = (data[0] >> 3) & 0x7 or 4
        orig_sec, orig_frac = struct.unpack("!II", data[40:48])     # client's transmit time
        rs, rf = ntp_ts(recv)
        ts, tf = ntp_ts(time.time())
        pkt = struct.pack("!BBbb II 4s II II II II",
                          (0 << 6) | (vn << 3) | 4,   # LI=0 (no warning), version, mode 4 = server
                          3, 6, -20,                   # stratum 3, poll 64 s, precision ~1 us
                          0, 0x00010000,               # root delay 0, root dispersion ~15 ms
                          b"JTSN",                     # reference id
                          rs, rf,                      # reference time
                          orig_sec, orig_frac,         # originate = client's transmit
                          rs, rf,                      # receive time
                          ts, tf)                      # transmit time
        s.sendto(pkt, addr)

if __name__ == "__main__":
    main()
