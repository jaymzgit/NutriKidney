"""
inline_weights.py — make an Ultralytics/LiteRT .tflite export loadable on Android.

Recent exports store weights after the flatbuffer (Buffer.offset/size). The Android
C API used by react-native-fast-tflite (litert 1.4.0) does not resolve those, so
every run fails with "Failed to run TFLite Model! Status: error". This moves the
weights back inside the flatbuffer; values are unchanged.

    python inline_weights.py weights.tflite ../assets/models/food_detect.tflite
"""

import io
import sys
import zipfile
from pathlib import Path

import flatbuffers
from ai_edge_litert import schema_py_generated as schema


def external_buffers(model: bytes) -> int:
    """Number of buffers whose data lives outside the flatbuffer."""
    m = schema.Model.GetRootAs(model, 0)
    return sum(m.Buffers(i).Offset() > 1 for i in range(m.BuffersLength()))


def inline_weights(model: bytes) -> bytes:
    m = schema.ModelT.InitFromPackedBuf(model, 0)
    for b in m.buffers:
        if b.offset > 1:
            b.data = model[b.offset : b.offset + b.size]
            b.offset = b.size = 0

    builder = flatbuffers.Builder(len(model))
    # The schema requires 16-byte aligned buffer data; the Python packer only aligns to 1.

    def pack_buffer(b):
        data = None
        if b.data is not None and len(b.data):
            raw = bytes(b.data)
            builder.StartVector(1, len(raw), 16)
            builder.head -= len(raw)
            builder.Bytes[builder.head : builder.head + len(raw)] = raw
            data = builder.EndVector()
        schema.BufferStart(builder)
        if data is not None:
            schema.BufferAddData(builder, data)
        return schema.BufferEnd(builder)

    for b in m.buffers:
        b.Pack = lambda _builder, b=b: pack_buffer(b)
    builder.Finish(m.Pack(builder), b"TFL3")
    out = io.BytesIO(bytes(builder.Output()))

    # Keep the appended zip (metadata.json: class names).
    if zipfile.is_zipfile(io.BytesIO(model)):
        with zipfile.ZipFile(io.BytesIO(model)) as src, zipfile.ZipFile(out, "a") as dst:
            for info in src.infolist():
                dst.writestr(info, src.read(info))
    return out.getvalue()


if __name__ == "__main__":
    src, dst = map(Path, sys.argv[1:3])
    dst.write_bytes(inline_weights(src.read_bytes()))
