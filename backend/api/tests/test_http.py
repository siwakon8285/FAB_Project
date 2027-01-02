"""Run the actual binary on an OS-assigned loopback port."""
import http.client
import json
import select
import signal
import socket
import subprocess
import unittest
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "target/debug/fab-api"
HEALTH = "/api/v1/health"
MARKER = "private-marker-for-tests"


class ApiTest(unittest.TestCase):
    def start(self):
        process = subprocess.Popen(
            [API], env={"FAB_API_PORT": "0", "TEST_MARKER": MARKER},
            stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
        )
        self.addCleanup(self.stop, process)
        self.assertTrue(select.select([process.stdout], [], [], 5)[0], "startup timeout")
        info = json.loads(process.stdout.readline())
        self.assertEqual(info["event"], "listening")
        self.assertGreater(info["port"], 0)
        self.port = info["port"]
        return process

    def stop(self, process):
        if process.poll() is None:
            process.terminate()
        try:
            stdout, stderr = process.communicate(timeout=5)
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
            self.fail("shutdown timeout")
        self.assertNotIn(MARKER, stdout + stderr)
        self.assertEqual(process.returncode, 0)

    def request(self, method, path, status):
        connection = http.client.HTTPConnection("127.0.0.1", self.port, timeout=3)
        try:
            connection.request(method, path, headers={"X-Request-ID": MARKER})
            response = connection.getresponse()
            body = response.read()
            self.assertEqual(response.status, status)
            self.assertEqual(response.getheader("Cache-Control"), "no-store")
            self.assertEqual(response.getheader("X-Content-Type-Options"), "nosniff")
            self.assertEqual(response.getheader("Content-Type"), "application/json")
            self.assertNotIn(MARKER, str(response.headers) + body.decode())
            return body
        finally:
            connection.close()

    def test_health_matches_openapi(self):
        spec = json.loads((ROOT / "openapi.json").read_text(encoding="utf-8"))
        responses = spec["paths"][HEALTH]["get"]["responses"]
        schema = responses["200"]["content"]["application/json"]["schema"]
        self.start()
        body = json.loads(self.request("GET", HEALTH, 200))
        self.assertFalse(schema["additionalProperties"])
        self.assertEqual(set(body), set(schema["required"]))
        for key, rule in schema["properties"].items():
            if "const" in rule:
                self.assertEqual(body[key], rule["const"])
        self.assertEqual(schema["properties"]["request_id"]["format"], "uuid")
        self.assertEqual(uuid.UUID(body["request_id"]).version, 4)

    def test_boot_health_and_interrupt(self):
        process = self.start()
        ids = set()
        for _ in range(2):
            payload = json.loads(self.request("GET", HEALTH + "?test=" + MARKER, 200))
            request_id = uuid.UUID(payload.pop("request_id"))
            self.assertEqual(request_id.version, 4)
            ids.add(request_id)
            self.assertEqual(payload, {"code": "OK", "message": "API is running"})
        self.assertEqual(len(ids), 2)
        process.send_signal(signal.SIGINT)
        self.assertEqual(process.wait(timeout=5), 0)

    def test_head_and_errors(self):
        self.start()
        self.assertEqual(self.request("HEAD", HEALTH, 200), b"")
        for method, path, status, code in [
            ("POST", HEALTH, 405, "METHOD_NOT_ALLOWED"),
            ("GET", "/" + MARKER, 404, "NOT_FOUND"),
        ]:
            payload = json.loads(self.request(method, path, status))
            self.assertEqual(set(payload), {"request_id", "message", "code"})
            self.assertEqual(payload["code"], code)

    def assert_start_fails(self, port, code):
        result = subprocess.run(
            [API], env={"FAB_API_PORT": port}, capture_output=True, text=True, timeout=5,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, "")
        self.assertEqual(json.loads(result.stderr), {"event": "startup_error", "code": code})

    def test_invalid_config_is_not_echoed(self):
        self.assert_start_fails(MARKER, "invalid_port")

    def test_port_conflict(self):
        with socket.socket() as occupied:
            occupied.bind(("127.0.0.1", 0))
            occupied.listen()
            self.assert_start_fails(str(occupied.getsockname()[1]), "bind_failed")
