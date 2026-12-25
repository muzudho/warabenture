import base64
import datetime
import fcntl
import hashlib
import json
import os
import pathlib
import re
import tempfile
import urllib.request


config = json.loads(base64.b64decode(payload))
live = pathlib.Path(config['livePath'])
deploy = pathlib.Path(config['deployPath'])
interval = datetime.timedelta(seconds=config['interval'])
assert live.is_dir() and not live.is_symlink()
game_content = re.compile(r'(?:go|shogi|renju|chess)/(?:game-analysis|self-play|development|lessons|tactics|official-games|experiments)/(?:[\w-]+/)*(?:index\.html|moves\.json|[\w.-]+\.(?:sgf|pgn|csa|kif|ki2|kifu|md))', re.ASCII | re.IGNORECASE)
news_files = {'index.html', 'news/index.html', 'news/recent.json', 'news/publication-status.json'}
bot_lot_records = re.compile(r'dev-journal/bot-lot/(?:journal|accounts)/(?:\d{4}/\d{2}/)?index\.html', re.ASCII)


def existing(file):
    return file.read_bytes() if file.exists() else None


def digest(data):
    return hashlib.sha256(data).hexdigest() if data is not None else None


def checked_target(relative, expected):
    measurement_files = {
        'dev-journal/measurements/index.html',
        'dev-journal/measurements/go-polypropylene/index.html',
        'dev-journal/measurements/shogi-maple/index.html',
        'dev-journal/measurements/renju-silicone/index.html',
        'dev-journal/measurements/chess-blik/index.html',
        'dev-journal/measurements/reversi-ebonite/index.html',
        'dev-journal/measurements/publication-status.json',
    }
    if config.get('scope') == 'reversi-practice':
        practice_files = {
            "assets/practice/site.js",
            "play-ground/lobby/index.html",
            "assets/studio-game-options.js",
            "assets/vendor/kifuwarabe-studio-0.6.0/reversi/config.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/lobby.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/match.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/style.css",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/shared/commentary-board.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/shared/commentary-board.css",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/shared/commentary-player.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/shared/pass-notice.js",
            "play-ground/match/reversi/latest/index.html",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/worker.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/dotnet.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/dotnet.native.cj11zsjddl.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/dotnet.native.wxvg9kqido.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/dotnet.runtime.er77secmon.js",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/KifuwarabeReversiPractice.odrow3beb2.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/LICENSE.TXT",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.IO.Pipelines.b3ldvk867i.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Linq.a08llhcabe.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Memory.edxxiedan3.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Private.CoreLib.y9rpl7msza.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Runtime.InteropServices.JavaScript.syckhhwkt6.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Runtime.Numerics.sa212y3hkz.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Text.Encodings.Web.g0eyaa7a0h.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/System.Text.Json.a0240har79.wasm",
            "assets/vendor/kifuwarabe-studio-0.6.1-dev/match/reversi/_framework/THIRD-PARTY-NOTICES.TXT",
            "play-ground/match/reversi/publication-status.json",
        }
        if relative not in practice_files:
            raise ValueError('Outside Reversi practice publication scope: ' + relative)
    elif config.get('scope') == 'reversi-bootstrap':
        reversi_files = {
        "assets/article-commentary.js",
        "assets/site-navigation.js",
        "assets/studio-game-options.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/shared/commentary-board.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/shared/commentary-board.css",
        "assets/vendor/kifuwarabe-studio-0.6.0/shared/commentary-player.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/shared/pass-notice.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/shared/studio.js",
        "reversi/index.html",
        "reversi/self-play/index.html",
        "reversi/lessons/index.html",
        "reversi/lessons/1/index.html",
        "reversi/tactics/index.html",
        "reversi/tactics/1/index.html",
        "reversi/self-play/20261223-1951-ebonite-corner-preference/index.html",
        "reversi/self-play/20261223-1951-ebonite-corner-preference/record.json",
        "reversi/self-play/20261223-1951-ebonite-corner-preference/record.ggf",
        "reversi/self-play/20261223-1951-ebonite-corner-preference/record.md",
        "assets/reversi-research-icon.png",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/app.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/config.js",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/example.ggf",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/example.md",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/index.html",
        "assets/vendor/kifuwarabe-studio-0.6.0/reversi/img/title.png",
        "play-ground/kifuwarabe-studio/reversi/latest/index.html",
        "play-ground/kifuwarabe-studio/reversi/latest/example.ggf",
        "play-ground/kifuwarabe-studio/reversi/latest/example.md",
        "index.html",
        "news/index.html",
        "news/recent.json",
        "reversi/publication-status.json",
        }
        if relative not in reversi_files:
            raise ValueError('Outside Reversi publication scope: ' + relative)
    elif config.get('scope') == 'measurements':
        if relative not in measurement_files:
            raise ValueError('Outside measurement publication scope: ' + relative)
    elif relative not in news_files and not game_content.fullmatch(relative) and not bot_lot_records.fullmatch(relative):
        raise ValueError('Outside article publication scope: ' + relative)
    target = live / relative
    assert target.is_relative_to(live) and target.resolve() == live.resolve() / relative, relative
    previous = existing(target)
    assert digest(previous) == expected, 'Published file changed: ' + relative
    return target, previous


def atomic_write(file, data):
    file.parent.mkdir(parents=True, exist_ok=True, mode=0o755)
    descriptor, temporary = tempfile.mkstemp(dir=file.parent)
    try:
        with os.fdopen(descriptor, 'wb') as stream:
            stream.write(data)
        os.chmod(temporary, 0o644)
        os.replace(temporary, file)
    finally:
        pathlib.Path(temporary).unlink(missing_ok=True)


def verify(relative, data):
    request = urllib.request.Request('http://127.0.0.1/' + relative,
                                     headers={'Host': 'warabenture.com', 'Cache-Control': 'no-cache'})
    with urllib.request.urlopen(request, timeout=12) as response:
        assert response.read() == data, relative


with (deploy / 'publication.lock').open('a') as lock:
    fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    status_path = config['statusPath']
    status_target, old_status = checked_target(status_path, config['statusHash'])
    previous_status = json.loads(old_status) if old_status else {}
    last = previous_status.get('checkedAt')
    now = datetime.datetime.now(datetime.timezone.utc)
    if not config['immediate'] and last and now < datetime.datetime.fromisoformat(last.replace('Z', '+00:00')) + interval:
        print(json.dumps({'result': 'deferred'}))
        raise SystemExit(0)

    pending = []
    for relative, expected, encoded in config['updates']:
        target, previous = checked_target(relative, expected)
        pending.append((relative, target, previous, base64.b64decode(encoded)))

    # Publish new attachments, then article pages, then refresh existing indexes.
    pending.sort(key=lambda entry: (entry[2] is not None, entry[0].endswith('.html')))
    written = []
    try:
        for relative, target, previous, data in pending:
            if data != previous:
                atomic_write(target, data)
                written.append((target, previous))
            verify(relative, data)
        stamp = datetime.datetime.now(datetime.timezone.utc)
        status = {
            'checkedAt': stamp.isoformat(),
            'nextCheckAt': (stamp + interval).isoformat(),
            'result': 'published' if written else 'unchanged',
        }
        atomic_write(status_target, json.dumps(status).encode())
        written.append((status_target, old_status))
        verify(status_path, json.dumps(status).encode())
    except BaseException:
        for target, previous in reversed(written):
            if previous is None:
                target.unlink()
            else:
                atomic_write(target, previous)
        raise
    print(json.dumps(status))
