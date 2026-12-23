import unittest

from detector import MODEL_PATH
from inline_weights import external_buffers


class ModelFileTest(unittest.TestCase):
    def test_weights_are_inside_the_flatbuffer(self):
        # Otherwise inference fails on Android only; fix with inline_weights.py.
        self.assertEqual(external_buffers(MODEL_PATH.read_bytes()), 0)


if __name__ == "__main__":
    unittest.main()
