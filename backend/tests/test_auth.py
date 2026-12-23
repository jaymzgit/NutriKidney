"""get_current_user must accept the key type Supabase publishes (ES256 or RS256) and answer 401, never 500."""

import json
import time
import unittest
from unittest import mock

import jwt
from cryptography.hazmat.primitives.asymmetric import ec, rsa
from fastapi.testclient import TestClient

from main import app
from routers import auth

EC_KEY = ec.generate_private_key(ec.SECP256R1())
RSA_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)


def jwk(algorithm, key, kid, alg):
    return {**json.loads(algorithm.to_jwk(key.public_key())), "kid": kid, "alg": alg, "use": "sig"}


JWKS = {
    "keys": [
        jwk(jwt.algorithms.ECAlgorithm, EC_KEY, "ec", "ES256"),
        jwk(jwt.algorithms.RSAAlgorithm, RSA_KEY, "rsa", "RS256"),
    ]
}


def token(key, alg, kid, **claims):
    body = {"sub": "user-1", "aud": "authenticated", "exp": time.time() + 60, **claims}
    return jwt.encode(body, key, algorithm=alg, headers={"kid": kid})


class AuthTests(unittest.TestCase):
    def setUp(self):
        patcher = mock.patch.object(auth, "_fetch_jwks", return_value=JWKS)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.client = TestClient(app)

    def me(self, tok):
        return self.client.get("/auth/me", headers={"Authorization": f"Bearer {tok}"})

    def test_accepts_es256_and_rs256(self):
        for tok in (token(EC_KEY, "ES256", "ec"), token(RSA_KEY, "RS256", "rsa")):
            r = self.me(tok)
            self.assertEqual((r.status_code, r.json()), (200, {"user_id": "user-1"}))

    def test_rejects_bad_tokens_with_401(self):
        other = ec.generate_private_key(ec.SECP256R1())
        bad = {
            "forged signature": token(other, "ES256", "ec"),
            "algorithm differs from key": token(RSA_KEY, "RS256", "ec"),
            "HMAC": token("x" * 32, "HS256", "ec"),
            "unknown key": token(EC_KEY, "ES256", "nope"),
            "expired": token(EC_KEY, "ES256", "ec", exp=time.time() - 60),
            "wrong audience": token(EC_KEY, "ES256", "ec", aud="anon"),
            "not a token": "abc",
        }
        for name, tok in bad.items():
            with self.subTest(name):
                self.assertEqual(self.me(tok).status_code, 401)


if __name__ == "__main__":
    unittest.main()
