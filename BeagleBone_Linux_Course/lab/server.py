#!/usr/bin/env python3
"""Server của lab: phục vụ trang khóa học và cho nút "Build và chạy thật" gọi lab.sh.

    python3 lab/server.py [--host 127.0.0.1] [--port 8000]

GET  /api/ping  -> {"ok": true, "kernel": ..., "kvm": ...}
POST /api/run   {"id": "bt03", "code": "<nội dung file bạn viết>"}
                -> stream text: log build, log máy ảo, dòng cuối "@@RESULT pass=N fail=M"
Chỉ một lần chạy tại một thời điểm, mỗi lần trong thư mục tạm riêng.
"""
import argparse
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

LAB = os.path.dirname(os.path.abspath(__file__))
COURSE = os.path.dirname(LAB)
LOCK = threading.Lock()
MAX_CODE = 256 * 1024
NAME_RE = re.compile(r'^[A-Za-z0-9_.-]+$')


def load_exercises():
    """Đọc window.EX_SRC trong exercises-data.js (nội dung là JSON)."""
    s = open(os.path.join(COURSE, 'exercises-data.js'), encoding='utf-8').read()
    return json.loads(s[s.index('{'):s.rindex('}') + 1])


EX = load_exercises()


def lab_info():
    out = subprocess.run(['bash', os.path.join(LAB, 'lab.sh'), 'info'],
                         capture_output=True, text=True).stdout
    info = dict(re.findall(r'^(\w+)\s*: (.*)$', out, re.M))
    return {'ok': 'THIẾU' not in out, 'kernel': info.get('kernel', ''),
            'kvm': info.get('kvm', '').startswith('có'), 'info': out}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        if self.path.startswith('/api/'):
            super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path.split('?')[0] in ('/api/ping', '/api/ping/'):
            return self.send_json(200, lab_info())
        if self.path.startswith('/api/'):
            return self.send_json(404, {'error': 'không có API này'})
        return super().do_GET()

    def do_POST(self):
        if self.path.split('?')[0] != '/api/run':
            return self.send_json(404, {'error': 'không có API này'})
        # Chặn trang web khác gọi vào (CSRF): bắt buộc JSON và cùng nguồn.
        if not self.headers.get('Content-Type', '').startswith('application/json') \
                or self.headers.get('Sec-Fetch-Site', 'same-origin') not in ('same-origin', 'none'):
            return self.send_json(403, {'error': 'chỉ nhận yêu cầu từ trang khóa học'})
        try:
            n = int(self.headers.get('Content-Length', '0'))
            if n > MAX_CODE * 2:
                return self.send_json(413, {'error': 'code quá lớn'})
            req = json.loads(self.rfile.read(n) or b'{}')
            ex = EX[req['id']]
            code = req['code']
            assert isinstance(code, str) and len(code) <= MAX_CODE
        except (ValueError, KeyError, AssertionError, TypeError):
            return self.send_json(400, {'error': 'yêu cầu sai: cần {"id": "btNN", "code": "..."}'})

        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.close_connection = True

        def say(line):
            try:
                self.wfile.write(line.encode())
                self.wfile.flush()
                return True
            except (BrokenPipeError, ConnectionResetError):
                return False

        if not LOCK.acquire(blocking=False):
            say('Đang có một lần chạy khác, đợi nó xong...\n')
            LOCK.acquire()
        work = tempfile.mkdtemp(prefix='ldd-run-')
        try:
            for f in ex['files']:
                if not NAME_RE.match(f['name']):
                    continue
                text = code if f.get('edit') else f['text']
                with open(os.path.join(work, f['name']), 'w', encoding='utf-8', newline='\n') as fh:
                    fh.write(text.replace('\r\n', '\n'))
            with open(os.path.join(work, 'Makefile'), 'w', newline='\n') as fh:
                fh.write(ex['makefile'])
            p = subprocess.Popen(['bash', os.path.join(LAB, 'lab.sh'), 'test', req['id'], work],
                                 stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                                 stdin=subprocess.DEVNULL, bufsize=0)
            alive = True
            for raw in iter(p.stdout.readline, b''):
                if alive:
                    alive = say(raw.decode('utf-8', 'replace'))
            p.wait()
            say('@@EXIT %d\n' % p.returncode)
        finally:
            shutil.rmtree(work, ignore_errors=True)
            LOCK.release()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--host', default=os.environ.get('LAB_HOST', '127.0.0.1'))
    ap.add_argument('--port', type=int, default=int(os.environ.get('PORT', '8000')))
    a = ap.parse_args()
    info = lab_info()
    print(info['info'].rstrip())
    if not info['ok']:
        print('\n!! Thiếu công cụ, nút "Build và chạy thật" sẽ báo lỗi. Hãy chạy bằng ./start.sh (Docker).')
    srv = ThreadingHTTPServer((a.host, a.port), partial(Handler, directory=COURSE))
    shown = 'localhost' if a.host in ('0.0.0.0', '127.0.0.1') else a.host
    print('\nKhóa học: http://%s:%d/  (Ctrl+C để dừng)' % (shown, a.port), flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
