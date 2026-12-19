import io
import wave
from functools import lru_cache
from http.server import BaseHTTPRequestHandler, HTTPServer
from piper import PiperVoice

import json
import onnxruntime as ort
from piper.config import PiperConfig

model = "/voice/en_US-lessac-medium.onnx"
options = ort.SessionOptions()
options.intra_op_num_threads = 1
options.inter_op_num_threads = 1
with open(model + ".json", encoding="utf-8") as config:
    voice = PiperVoice(ort.InferenceSession(model, sess_options=options, providers=["CPUExecutionProvider"]),
                       PiperConfig.from_dict(json.load(config)))

@lru_cache(maxsize=4)
def render(text):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        voice.synthesize_wav(text, wav)
    return buf.getvalue()

class Reader(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        if self.path != "/read" or not 0 < length <= 16000:
            self.send_error(400)
            return
        audio = render(self.rfile.read(length).decode("utf-8"))
        self.send_response(200)
        self.send_header("Content-Type", "audio/wav")
        self.send_header("Content-Length", str(len(audio)))
        self.end_headers()
        self.wfile.write(audio)

HTTPServer(("0.0.0.0", 8080), Reader).serve_forever()
