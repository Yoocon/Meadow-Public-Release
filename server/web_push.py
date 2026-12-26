"""Sends one encrypted message to one phone, through the push service of its maker (Apple, Google, Mozilla or Microsoft).

The steps are those of the standards, RFC 8291 (the message) and RFC 8292 (who sends it). All the cryptography in them is
done by the Python package cryptography. Without it there are no phone alerts, and everything else works as before. The push service sees that something was sent, not what.
"""

import base64
import json
import os
import struct
import time
import urllib.error
import urllib.parse
import urllib.request

from files import write_whole

try:
    from cryptography.hazmat.primitives import hashes, serialization
    from cryptography.hazmat.primitives.asymmetric import ec
    from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from cryptography.hazmat.primitives.kdf.hkdf import HKDF

    READY = True
except ImportError:
    READY = False

# Where a phone may ask to be reached. Any other address is refused, so nobody can make this server call one of their choice
SERVICES = tuple(
    os.environ.get(
        "MEADOW_PUSH_SERVICES", ".push.apple.com fcm.googleapis.com .push.services.mozilla.com .notify.windows.com"
    ).split()
)
# The standard wants an address to complain to. Nothing private goes there; a service that insists gets another one with this setting
CONTACT = os.environ.get("MEADOW_PUSH_CONTACT", "https://example.com")
SIGNED_FOR = 12 * 3600  # Apple: at most a day, and never made new more often than once an hour


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def unb64(text):
    return base64.urlsafe_b64decode(str(text) + "=" * (-len(str(text)) % 4))


def allowed(endpoint):
    try:
        at = urllib.parse.urlsplit(endpoint)
        host, port = at.hostname or "", at.port
    except ValueError:
        return False
    if f"{host}:{port}" in SERVICES:  # only in the tests
        return True
    return (
        at.scheme == "https"
        and port in (None, 443)
        and not at.username
        and any(host == s or (s[0] == "." and host.endswith(s)) for s in SERVICES)
    )


def checked(subscription):
    """What a browser gives when alerts are turned on: {"endpoint", "p256dh", "auth"}, or None when it is something else."""
    try:
        endpoint, keys = subscription["endpoint"], subscription["keys"]
        point, auth = unb64(keys["p256dh"]), unb64(keys["auth"])
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), point)
        return (
            {"endpoint": endpoint, "p256dh": b64(point), "auth": b64(auth)}
            if len(auth) == 16 and len(endpoint) < 700 and allowed(endpoint)
            else None
        )
    except (KeyError, TypeError, ValueError):
        return None


def public(key):
    return key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)


def derive(secret, salt, info, length):
    return HKDF(algorithm=hashes.SHA256(), length=length, salt=salt, info=info).derive(secret)


def seal(text, p256dh, auth, once=None, salt=None):
    """RFC 8291: a message that only this one phone can open. `once` and `salt` are new for each message; the test gives its own."""
    once, salt = once or ec.generate_private_key(ec.SECP256R1()), salt or os.urandom(16)
    phone, mine = unb64(p256dh), public(once)
    shared = once.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), phone))
    secret = derive(shared, unb64(auth), b"WebPush: info\0" + phone + mine, 32)
    key, nonce = (
        derive(secret, salt, b"Content-Encoding: aes128gcm\0", 16),
        derive(secret, salt, b"Content-Encoding: nonce\0", 12),
    )
    return salt + struct.pack(">IB", 4096, len(mine)) + mine + AESGCM(key).encrypt(nonce, text + b"\x02", None)


class Sender:
    """The server's own key. It is made at the first start, stays in a file that only the hub can read, and is never shown."""

    def __init__(self, path):
        try:
            with open(path, "rb") as f:
                self.key = serialization.load_pem_private_key(f.read(), None)
        except FileNotFoundError:
            self.key = ec.generate_private_key(ec.SECP256R1())
            text = self.key.private_bytes(
                serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
            )
            write_whole(path, text)
        self.public = b64(public(self.key))
        self.passes = {}  # push service: (made at, what it signs in with)

    def sign_in(self, endpoint):
        """RFC 8292: says to a push service who sends, for half a day."""
        at = urllib.parse.urlsplit(endpoint)
        service, now = f"{at.scheme}://{at.netloc}", time.time()
        made, text = self.passes.get(service, (0, ""))
        if now - made > SIGNED_FOR - 3600:
            words = ".".join(
                b64(json.dumps(part, separators=(",", ":")).encode())
                for part in ({"typ": "JWT", "alg": "ES256"}, {"aud": service, "exp": int(now + SIGNED_FOR), "sub": CONTACT})
            )
            r, s = decode_dss_signature(self.key.sign(words.encode(), ec.ECDSA(hashes.SHA256())))
            made, text = now, f"vapid t={words}.{b64(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}, k={self.public}"
            self.passes[service] = (made, text)
        return text

    def send(self, phone, message, topic, lasts=12 * 3600):
        """ "sent", "gone" (this phone does not want any more), "later" (try again), or why the push service refused it."""
        head = {
            "Authorization": self.sign_in(phone["endpoint"]),
            "Content-Encoding": "aes128gcm",
            "Content-Type": "application/octet-stream",
            "TTL": str(lasts),
            "Urgency": "high",
            "Topic": topic,
        }
        ask = urllib.request.Request(
            phone["endpoint"],
            seal(json.dumps(message, ensure_ascii=False).encode(), phone["p256dh"], phone["auth"]),
            head,
            method="POST",
        )
        try:
            with urllib.request.urlopen(ask, timeout=10):
                return "sent"
        except urllib.error.HTTPError as e:
            if e.code in (404, 410):
                return "gone"
            if e.code == 429 or e.code >= 500:
                return "later"
            try:
                why = str(json.loads(e.read(400)).get("reason", ""))
            except (OSError, ValueError, AttributeError):
                why = ""
            return f"{e.code} {''.join(c for c in why if c.isalnum())[:40]}".strip()
        except OSError:
            return "later"
