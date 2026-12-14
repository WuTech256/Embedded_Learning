#!/usr/bin/env python3
"""Sinh exercises-data.js (bài tập code) và src-data.js (source repo) cho khóa học.

  python3 tools/build-data.py            # mặc định đọc third_party/ (đã có sẵn trong repo)
  python3 tools/build-data.py --repo <linux-device-driver-1> --repo2 <EmbeddedLinuxBBB>
  python3 tools/build-data.py --test <thư mục kernel headers> --work <thư mục tạm>

Trong file lời giải, vùng học viên phải tự viết nằm giữa hai dòng:
    //<< TODO n: mô tả
    ...code lời giải...
    //>> code tạm (tùy chọn, ví dụ: return -ENOSYS;)
Bản cho học viên thay cả vùng bằng /* TODO n: mô tả */ và code tạm.
"""
import argparse, json, os, re, shutil, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
EX_DIR = os.path.join(ROOT, 'src-ex')

BEGIN = re.compile(r'^(\s*)//<<\s?(.*)$')
END = re.compile(r'^\s*//>>\s?(.*)$')


def split(text):
    """Trả về (lời giải, bản học viên)."""
    sol, start, region = [], [], None
    for line in text.split('\n'):
        m = BEGIN.match(line)
        if m:
            region = (m.group(1), m.group(2))
            sol.append(f'{region[0]}/* {region[1]} */')
            start.append(f'{region[0]}/* {region[1]} */')
            continue
        m = END.match(line)
        if m and region:
            if m.group(1).strip():
                start.append(region[0] + m.group(1).strip())
            region = None
            continue
        sol.append(line)
        if region is None:
            start.append(line)
    if region:
        raise SystemExit('thiếu //>>')
    return '\n'.join(sol), '\n'.join(start)


def makefile(cfiles):
    objs = ' '.join(f[:-2] + '.o' for f in cfiles)
    return ('obj-m := ' + objs + '\n'
            'KDIR ?= /lib/modules/$(shell uname -r)/build\n\n'
            'all:\n\t$(MAKE) -C $(KDIR) M=$(PWD) modules\n\n'
            'clean:\n\t$(MAKE) -C $(KDIR) M=$(PWD) clean\n')


def exercises():
    out = {}
    for ex in sorted(os.listdir(EX_DIR)):
        d = os.path.join(EX_DIR, ex)
        files, edit = [], None
        for name in sorted(os.listdir(d)):
            text = open(os.path.join(d, name), encoding='utf-8').read().rstrip('\n') + '\n'
            f = {'name': name, 'text': text}
            if '//<<' in text:
                f['text'], f['starter'] = split(text)
                f['edit'] = True
                edit = name
            files.append(f)
        # file học viên sửa lên đầu, sau đó .h, file khác
        files.sort(key=lambda f: (not f.get('edit'), not f['name'].endswith('.h'), f['name']))
        mods = [f['name'] for f in files if f['name'].endswith('.c') and not f['name'].endswith('_app.c')]
        out[ex] = {'edit': edit, 'files': files, 'makefile': makefile(sorted(mods))}
    return out


def repo_files(repo):
    keep = []
    for top in ('custom_drivers', 'dts', 'overlays', 'scripts'):
        for dp, dn, fn in os.walk(os.path.join(repo, top)):
            dn.sort()
            for n in sorted(fn):
                if n.startswith('.') or n.endswith(('.dtbo', '.o', '.ko')):
                    continue
                p = os.path.join(dp, n)
                try:
                    t = open(p, encoding='utf-8').read()
                except UnicodeDecodeError:
                    t = open(p, encoding='latin-1').read()
                keep.append({'p': os.path.relpath(p, repo), 't': t.lstrip('\ufeff').replace('\r\n', '\n')})
    return keep


REPO2_KEEP = re.compile(r'(\.(c|h|txt|sh)$|/rc[SK]$|/S\d\d\w+$|/compilation_commands$)')
REPO2_SKIP = re.compile(r'(^\.git/|/\.metadata/|/curl/|/\.|^Project_Src/Drivers/readme\.txt$|^course_resources/java_installation_guide/)')


def repo2_files(repo):
    """EmbeddedLinuxBBB: chỉ lấy file văn bản (code C, ghi chú, uEnv, init script); bỏ ảnh, PDF, file nhị phân, header của curl."""
    keep = []
    for dp, dn, fn in os.walk(repo):
        dn.sort()
        for n in sorted(fn):
            p = os.path.join(dp, n)
            rel = os.path.relpath(p, repo)
            if REPO2_SKIP.search(rel) or not REPO2_KEEP.search(rel) or os.path.getsize(p) < 8:
                continue
            raw = open(p, 'rb').read()
            if b'\0' in raw:
                continue
            try:
                t = raw.decode('utf-8')
            except UnicodeDecodeError:
                t = raw.decode('latin-1')
            # API key của dịch vụ bên ngoài: không phát tán lại
            t = re.sub(r'apiKey=[0-9a-f]{20,}', 'apiKey=YOUR_API_KEY', t)
            keep.append({'p': rel, 't': t.lstrip('\ufeff').replace('\r\n', '\n')})
    keep.sort(key=lambda f: (not f['p'].startswith('Project_Src'), f['p']))
    return keep


def test(data, kdir, work):
    ok = True
    for ex, e in data.items():
        for variant in ('sol', 'start'):
            d = os.path.join(work, ex + '-' + variant)
            shutil.rmtree(d, ignore_errors=True)
            os.makedirs(d)
            for f in e['files']:
                t = f['starter'] if (variant == 'start' and f.get('edit')) else f['text']
                open(os.path.join(d, f['name']), 'w').write(t)
            open(os.path.join(d, 'Makefile'), 'w').write(e['makefile'])
            r = subprocess.run(['make', 'KDIR=' + kdir], cwd=d, capture_output=True, text=True, env=dict(os.environ, PWD=d))
            log = r.stdout + r.stderr
            warns = [l for l in log.split('\n') if 'warning:' in l and 'compiler differs' not in l]
            apps = [f['name'] for f in e['files'] if f['name'].endswith('_app.c')]
            for a in apps:
                ra = subprocess.run(['gcc', '-Wall', a, '-o', a[:-2]], cwd=d, capture_output=True, text=True)
                if ra.returncode:
                    log += ra.stderr
                    r = ra
                warns += [l for l in ra.stderr.split('\n') if 'warning:' in l]
            kos = sorted(x for x in os.listdir(d) if x.endswith('.ko'))
            status = 'OK ' if r.returncode == 0 else 'ERR'
            if r.returncode:
                ok = False
            if variant == 'sol' and warns:
                ok = False
            print(f'{status} {ex:5} {variant:5} {",".join(kos):32} warnings={len(warns)}')
            for w in warns:
                print('      ', w.split('/')[-1][:150])
            if r.returncode:
                print('\n'.join(l for l in log.split('\n') if 'error' in l)[:2000])
    return ok


def main():
    ap = argparse.ArgumentParser()
    tp = os.path.join(ROOT, 'third_party')
    ap.add_argument('--repo', default=os.path.join(tp, 'linux-device-driver-1'))
    ap.add_argument('--repo2', default=os.path.join(tp, 'EmbeddedLinuxBBB'),
                    help='bản sao của https://github.com/niekiran/EmbeddedLinuxBBB')
    ap.add_argument('--test')
    ap.add_argument('--work')
    a = ap.parse_args()
    data = exercises()
    js = '/* Sinh tự động bởi tools/build-data.py — đừng sửa tay. */\nwindow.EX_SRC = ' + json.dumps(data, ensure_ascii=False, indent=0) + ';\n'
    open(os.path.join(ROOT, 'exercises-data.js'), 'w', encoding='utf-8').write(js)
    src = repo_files(a.repo)
    js = ('/* Sinh tự động bởi tools/build-data.py từ https://github.com/niekiran/linux-device-driver-1 — đừng sửa tay. */\n'
          'window.REPO_SRC = ' + json.dumps(src, ensure_ascii=False) + ';\n')
    open(os.path.join(ROOT, 'src-data.js'), 'w', encoding='utf-8').write(js)
    print(len(data), 'bài tập,', len(src), 'file source')
    if os.path.isdir(a.repo2):
        src2 = repo2_files(a.repo2)
        js = ('/* Sinh tự động bởi tools/build-data.py từ https://github.com/niekiran/EmbeddedLinuxBBB (GPLv3) — đừng sửa tay. */\n'
              'window.REPO_SRC2 = ' + json.dumps(src2, ensure_ascii=False) + ';\n')
        open(os.path.join(ROOT, 'src-data2.js'), 'w', encoding='utf-8').write(js)
        print(len(src2), 'file source EmbeddedLinuxBBB')
    if a.test:
        sys.exit(0 if test(data, a.test, a.work) else 1)


main()
