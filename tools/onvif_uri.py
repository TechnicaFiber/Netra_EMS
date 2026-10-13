import base64, hashlib, os, re, ssl, sys, urllib.request
from datetime import datetime, timezone
IPS = sys.argv[1:] or ["192.168.1.51", "192.168.1.52"]
USER, PW = "admin", "Admin@123"
CTX = ssl._create_unverified_context()

def sec_header():
    nonce = os.urandom(16)
    created = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    digest = base64.b64encode(hashlib.sha1(nonce + created.encode() + PW.encode()).digest()).decode()
    return (f'<s:Header><Security xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-secext-1.0.xsd">'
            f'<UsernameToken><Username>{USER}</Username>'
            f'<Password Type="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-username-token-profile-1.0#PasswordDigest">{digest}</Password>'
            f'<Nonce EncodingType="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-soap-message-security-1.0#Base64Binary">{base64.b64encode(nonce).decode()}</Nonce>'
            f'<Created xmlns="http://docs.oasis-open.org/wss/2004/01/oasis-200401-wss-wssecurity-utility-1.0.xsd">{created}</Created>'
            f'</UsernameToken></Security></s:Header>')

def soap(url, body):
    env = ('<?xml version="1.0" encoding="UTF-8"?><s:Envelope xmlns:s="http://www.w3.org/2003/05/soap-envelope">'
           + sec_header() + f'<s:Body>{body}</s:Body></s:Envelope>')
    r = urllib.request.Request(url, data=env.encode(), headers={"Content-Type": "application/soap+xml; charset=utf-8"})
    try:
        return urllib.request.urlopen(r, timeout=8, context=CTX).read().decode(errors="replace")
    except urllib.error.HTTPError as e:
        return e.read().decode(errors="replace")

for ip in IPS:
    print(f"\n===== {ip} =====")
    done = False
    for scheme in ("http", "https"):
        url = f"{scheme}://{ip}/onvif/media_service"
        try:
            prof = soap(url, '<GetProfiles xmlns="http://www.onvif.org/ver10/media/wsdl"/>')
        except Exception as e:
            print(f"{scheme}: no ONVIF reply ({e})"); continue
        tokens = re.findall(r'Profiles[^>]*token="([^"]+)"', prof)
        if not tokens:
            print(f"{scheme}: reply without profiles:", re.sub(r"\s+", " ", prof)[:200]); continue
        for t in tokens:
            body = ('<GetStreamUri xmlns="http://www.onvif.org/ver10/media/wsdl"><StreamSetup>'
                    '<Stream xmlns="http://www.onvif.org/ver10/schema">RTP-Unicast</Stream>'
                    '<Transport xmlns="http://www.onvif.org/ver10/schema"><Protocol>RTSP</Protocol></Transport>'
                    f'</StreamSetup><ProfileToken>{t}</ProfileToken></GetStreamUri>')
            m = re.search(r"<[^>]*Uri>([^<]+)</", soap(url, body))
            print(f"profile {t}:  {m.group(1).replace('&amp;', '&') if m else '(no uri)'}")
        done = True
        break
    if not done:
        print("ONVIF did not return stream addresses")
