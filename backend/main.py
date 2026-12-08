
import base64
import hashlib
import json
import os
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import webview

# Resolve paths for both normal Python launches and the PyInstaller bundle.
if getattr(sys, "frozen", False):
    PROJECT_ROOT = Path(sys._MEIPASS)
else:
    PROJECT_ROOT = Path(__file__).resolve().parent.parent
DIST_ENTRY = PROJECT_ROOT / "dist" / "index.html"

# Spotify OAuth configuration. Environment variables can override these defaults.
CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID", "28d16dbf68e64d23991cb72f4832d5aa")
REDIRECT_URI = os.getenv("SPOTIFY_REDIRECT_URI", "http://127.0.0.1:8888/callback")
SCOPES = (
    "streaming user-read-private user-read-playback-state "
    "user-modify-playback-state user-read-currently-playing "
    "playlist-read-private playlist-read-collaborative user-library-read user-library-modify "
    "playlist-modify-public playlist-modify-private"
)
REQUIRED_SCOPES = {
    "streaming",
    "user-read-private",
    "playlist-read-private",
    "playlist-read-collaborative",
    "user-library-modify",
    "playlist-modify-public",
    "playlist-modify-private",
}

# Persist the refresh token and approved permissions between app launches.
# The short-lived access token remains in memory only.
TOKEN_FILE = Path.home() / ".myplayer_token"
SCOPE_FILE = Path.home() / ".myplayer_scopes"


class SpotifyTokenError(RuntimeError):
    pass


class Api:

    def __init__(self):
        self.access = None
        self.expires = 0
        self.refresh = TOKEN_FILE.read_text().strip() if TOKEN_FILE.exists() else None
        self.scopes = (
            set(SCOPE_FILE.read_text().split()) if SCOPE_FILE.exists() else set()
        )
        self._window = None  # underscore = hidden from JS
        self._maximized = False

    # Desktop window controls and frontend connectivity.
    def ping(self):
        return "ok"

    def minimize(self):
        self._window.minimize()

    def toggle_maximize(self):
        if self._maximized:
            self._window.restore()
        else:
            self._window.maximize()
        self._maximized = not self._maximized

    def close(self):
        self._window.destroy()

    # Spotify OAuth token handling.
    def _token(self, data):
        # Spotify's token endpoint expects URL-encoded form data!!!
        body = urllib.parse.urlencode({"client_id": CLIENT_ID, **data}).encode()
        request = urllib.request.Request(
            "https://accounts.spotify.com/api/token",
            data=body,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        try:
            with urllib.request.urlopen(request) as response:
                raw = response.read()
                try:
                    token = json.loads(raw) if raw.strip() else None
                except (json.JSONDecodeError, UnicodeDecodeError) as error:
                    raise RuntimeError(
                        f"Spotify token endpoint returned an invalid response (HTTP {response.status})."
                    ) from error
                if not isinstance(token, dict):
                    raise RuntimeError(
                        f"Spotify token endpoint returned an empty response (HTTP {response.status})."
                    )
        except urllib.error.HTTPError as error:
            try:
                raw = error.read()
                details = json.loads(raw) if raw.strip() else {}
            except (json.JSONDecodeError, UnicodeDecodeError):
                details = {}
            if not isinstance(details, dict):
                details = {}
            message = (
                details.get("error_description") or details.get("error") or str(error)
            )
            raise SpotifyTokenError(f"Spotify sign-in failed: {message}") from error
        except urllib.error.URLError as error:
            raise RuntimeError(
                f"Could not reach Spotify to complete sign-in: {error.reason}"
            ) from error

        # Validate the fields required for authenticated API requests.
        access_token = token.get("access_token")
        expires_in = token.get("expires_in")
        if not access_token or not isinstance(expires_in, (int, float)):
            raise RuntimeError(
                "Spotify token response is missing its access token or expiry."
            )

        self.access = access_token
        self.expires = time.time() + expires_in - 30

        # Save a refresh token when Spotify provides one. Restrict file
        # permissions where the operating system supports it.
        refresh_token = token.get("refresh_token")
        if refresh_token:
            self.refresh = refresh_token
            TOKEN_FILE.write_text(refresh_token)
            try:
                TOKEN_FILE.chmod(0o600)
            except OSError:
                pass
        if isinstance(token.get("scope"), str):
            self.scopes = set(token["scope"].split())
        elif data.get("grant_type") == "authorization_code":
            self.scopes = set(SCOPES.split())

    def logged_in(self):
        return bool(self.refresh and REQUIRED_SCOPES.issubset(self.scopes))

    def get_access_token(self):
        if not self.logged_in():
            raise RuntimeError(
                "Sign in again and approve Spotify playback, playlist, and library access."
            )
        if time.time() > self.expires:
            try:
                self._token(
                    {"grant_type": "refresh_token", "refresh_token": self.refresh}
                )
            except SpotifyTokenError as error:
                self.refresh = None
                self.scopes.clear()
                TOKEN_FILE.unlink(missing_ok=True)
                SCOPE_FILE.unlink(missing_ok=True)
                raise RuntimeError(str(error)) from error
        if not self.access:
            raise RuntimeError(
                "Spotify did not return an access token. Please sign in again."
            )
        return self.access

    # Spotify sign-in using OAuth 2.0 Authorization Code flow with PKCE.
    def login(self):
        verifier = secrets.token_urlsafe(64)
        state = secrets.token_urlsafe(32)
        challenge = (
            base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
            .rstrip(b"=")
            .decode()
        )
        result = {}

        redirect = urllib.parse.urlsplit(REDIRECT_URI)
        try:
            redirect_port = redirect.port
        except ValueError:
            redirect_port = None
        if (
            redirect.scheme != "http"
            or redirect.hostname not in {"127.0.0.1", "localhost"}
            or not redirect_port
            or not redirect.path
            or redirect.query
            or redirect.fragment
        ):
            return {
                "ok": False,
                "error": "SPOTIFY_REDIRECT_URI must be an HTTP loopback URL with a valid port and callback path, without query or fragment.",
            }

        # Temporary local server that receives Spotify's browser redirect.
        class Handler(BaseHTTPRequestHandler):
            def do_GET(handler):
                callback = urllib.parse.urlsplit(handler.path)
                handler.send_response(200)
                handler.send_header("Content-Type", "text/html; charset=utf-8")
                handler.send_header("Cache-Control", "no-store")
                handler.end_headers()
                if callback.path != redirect.path:
                    result["error"] = "Spotify returned to an unexpected callback URL."
                    handler.wfile.write(
                        b"<h1>Sign-in could not be completed</h1><p>Return to the app.</p>"
                    )
                    return

                query = urllib.parse.parse_qs(callback.query)
                returned_state = query.get("state", [""])[0]
                if not secrets.compare_digest(returned_state, state):
                    result["error"] = (
                        "Spotify sign-in state verification failed. Please try again."
                    )
                    handler.wfile.write(
                        b"<h1>Sign-in could not be verified</h1><p>Return to the app.</p>"
                    )
                    return

                if query.get("error"):
                    result["error"] = query.get("error_description", query["error"])[0]
                    handler.wfile.write(
                        b"<h1>Sign-in was not approved</h1><p>Return to the app to try again.</p>"
                    )
                    return

                result["code"] = query.get("code", [None])[0]
                handler.wfile.write(
                    b"<h1>Sign-in complete</h1><p>You can return to the app.</p>"
                )

            def log_message(handler, *args):
                pass

        try:
            server = HTTPServer(("127.0.0.1", redirect_port), Handler)
        except OSError as error:
            return {
                "ok": False,
                "error": f"Could not open the sign-in callback on port {redirect_port}: {error}",
            }
        # Wait up to three minutes for the browser sign-in to complete.
        server.timeout = 180
        try:
            authorize_url = (
                "https://accounts.spotify.com/authorize?"
                + urllib.parse.urlencode(
                    {
                        "client_id": CLIENT_ID,
                        "response_type": "code",
                        "redirect_uri": REDIRECT_URI,
                        "scope": SCOPES,
                        "state": state,
                        "code_challenge_method": "S256",
                        "code_challenge": challenge,
                    }
                )
            )
            if not webbrowser.open(authorize_url):
                return {
                    "ok": False,
                    "error": "Could not open a browser for Spotify sign-in.",
                }

            server.handle_request()
        except OSError as error:
            return {"ok": False, "error": f"Spotify sign-in callback failed: {error}"}
        finally:
            server.server_close()

        if result.get("error"):
            return {"ok": False, "error": result["error"]}
        if not result.get("code"):
            return {
                "ok": False,
                "error": (
                    "Spotify sign-in timed out. Verify that the redirect URI "
                    f"{REDIRECT_URI} is registered exactly in the Spotify Developer Dashboard."
                ),
            }

        try:
            self._token(
                {
                    "grant_type": "authorization_code",
                    "code": result["code"],
                    "redirect_uri": REDIRECT_URI,
                    "code_verifier": verifier,
                }
            )
        except (RuntimeError, KeyError) as error:
            return {"ok": False, "error": str(error)}

        if not REQUIRED_SCOPES.issubset(self.scopes):
            return {
                "ok": False,
                "error": "Some required Spotify permissions were not granted. Please sign in again and approve the requested permissions.",
            }
        SCOPE_FILE.write_text(" ".join(sorted(self.scopes)))
        return {"ok": True}

    # Spotify Web API proxy. The frontend calls this method instead of
    # making authenticated requests directly, keeping token handling in Python
    # ---- Spotify Web API proxy ----

    def call(self, method, path, body=None):
        if not self.refresh:
            return {"status": 401, "data": None}

        if time.time() > self.expires:
            try:
                self._token(
                    {"grant_type": "refresh_token", "refresh_token": self.refresh}
                )
            except SpotifyTokenError as error:
                self.refresh = None
                TOKEN_FILE.unlink(missing_ok=True)
                return {"status": 401, "data": {"error": {"message": str(error)}}}
            except RuntimeError as error:
                return {"status": 503, "data": {"error": {"message": str(error)}}}

        request = urllib.request.Request(
            "https://api.spotify.com/v1" + path,
            method=method,
            data=(
                json.dumps(body).encode()
                if body is not None
                else (b"" if method != "GET" else None)
            ),
            headers={
                "Authorization": "Bearer " + self.access,
                "Content-Type": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request) as response:
                raw = response.read()
                try:
                    data = json.loads(raw) if raw.strip() else None
                except (json.JSONDecodeError, UnicodeDecodeError):
                    if not 200 <= response.status < 300:
                        return {
                            "status": response.status,
                            "data": {
                                "error": {
                                    "message": "Spotify returned an invalid response."
                                }
                            },
                        }
                    data = None
                return {
                    "status": response.status,
                    "data": data,
                }
        except urllib.error.HTTPError as error:
            raw = error.read()
            try:
                data = json.loads(raw) if raw.strip() else None
            except (json.JSONDecodeError, UnicodeDecodeError):
                data = {"error": {"message": raw.decode(errors="replace")}}
            return {"status": error.code, "data": data}
        except urllib.error.URLError as error:
            return {"status": 503, "data": {"error": {"message": str(error.reason)}}}

    # Clear the saved session when the user signs out.
    def logout(self):
        self.access, self.expires, self.refresh = None, 0, None
        self.scopes.clear()
        TOKEN_FILE.unlink(missing_ok=True)
        SCOPE_FILE.unlink(missing_ok=True)
        return True


def main():
    if not CLIENT_ID:
        raise RuntimeError("Set the SPOTIFY_CLIENT_ID environment variable first.")

    url = os.getenv("PYWEBVIEW_URL")
    if url:
        entry = url
    elif DIST_ENTRY.is_file():
        entry = str(DIST_ENTRY)
    else:
        raise FileNotFoundError(
            f"Could not find {DIST_ENTRY}. Run 'npm run build' before starting the desktop app."
        )

    api = Api()

    window = webview.create_window(
        "Re-Spotify",
        entry,
        js_api=api,
        width=1280,
        height=800,
        min_size=(800, 600),
        background_color="#000000",
        resizable=True,
        frameless=True,
        easy_drag=False,
    )
    api._window = window
    webview.start(http_server=True, debug=os.getenv("PYWEBVIEW_DEBUG") == "1")


if __name__ == "__main__":
    main()
