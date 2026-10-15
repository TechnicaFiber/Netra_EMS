import socket, hashlib, base64, re, sys
IPS = sys.argv[1:] or ["192.168.1.51", "192.168.1.52"]
USERS = [("admin", "Admin@123"), ("admin", "admin@123")]
PATHS = ["/cam/realmonitor?channel=1&subtype=1", "/cam/realmonitor?channel=1&subtype=0",
         "/Streaming/Channels/102", "/Streaming/Channels/101", "/h264/ch1/sub/av_stream",
         "/stream1", "/stream2", "/onvif1", "/live/ch00_1", "/11", "/"]
PORT = int(__import__("os").environ.get("RTSP_PORT", "554"))

def req(ip, uri, auth=None):
    s = socket.create_connection((ip, PORT), timeout=5)
    msg = f"DESCRIBE {uri} RTSP/1.0\r\nCSeq: 2\r\nAccept: application/sdp\r\nUser-Agent: probe\r\n"
    if auth: msg += f"Authorization: {auth}\r\n"
    s.sendall((msg + "\r\n").encode()); data = b""
    try:
        while b"\r\n\r\n" not in data:
            d = s.recv(4096)
            if not d: break
            data += d
    finally:
        s.close()
    head = data.decode(errors="replace")
    m = re.match(r"RTSP/1\.\d (\d+)", head)
    return (int(m.group(1)) if m else 0), head

def md5(x): return hashlib.md5(x.encode()).hexdigest()

def auth_header(head, user, pw, uri):
    m = re.search(r'WWW-Authenticate:\s*Digest\s+(.*)', head, re.I)
    if m:
        p = dict(re.findall(r'(\w+)="?([^",]*)"?', m.group(1)))
        ha1 = md5(f"{user}:{p.get('realm','')}:{pw}"); ha2 = md5(f"DESCRIBE:{uri}")
        r = md5(f"{ha1}:{p.get('nonce','')}:{ha2}")
        return (f'Digest username="{user}", realm="{p.get("realm","")}", nonce="{p.get("nonce","")}", '
                f'uri="{uri}", response="{r}"')
    if re.search(r'WWW-Authenticate:\s*Basic', head, re.I):
        return "Basic " + base64.b64encode(f"{user}:{pw}".encode()).decode()
    return None

for ip in IPS:
    print(f"\n===== {ip} =====")
    try:
        _, h = req(ip, f"rtsp://{ip}:{PORT}/")
        srv = re.search(r"Server:\s*(.*)", h, re.I)
        print("RTSP server says:", srv.group(1).strip() if srv else "(no name)")
    except Exception as e:
        print("cannot talk RTSP:", e); continue
    for path in PATHS:
        uri = f"rtsp://{ip}:{PORT}{path}"
        try:
            code, head = req(ip, uri)
            res = code
            if code == 401:
                for u, pw in USERS:
                    a = auth_header(head, u, pw, uri)
                    if not a: break
                    code2, _ = req(ip, uri, a)
                    res = f"401 -> {code2} with {u}/{pw}"
                    if code2 == 200: break
            print(f"{str(res):<32} {path}")
        except Exception as e:
            print(f"{'error: '+str(e):<32} {path}")
