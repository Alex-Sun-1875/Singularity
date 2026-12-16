"""Local build preview using Python's standard static-file server."""
from argparse import ArgumentParser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re

parser = ArgumentParser()
parser.add_argument('--port', type=int, default=7458)
parser.add_argument('--directory', type=Path, required=True)
args = parser.parse_args()
directory = args.directory.resolve(strict=True)
if not (directory / 'index.html').is_file():
    parser.error('The directory must contain a completed Web build.')

project = Path(__file__).resolve().parents[1]
previous = None
if directory.parent == project / 'build' and directory.name == 'concept-2d':
    previous = project / 'temp' / 'web-preview-previous' / directory.name

class PreviewHandler(SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    # Windows file associations can map .js to text/plain, which browsers
    # reject for ES modules (including the data lab's entry and rules).
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.mjs': 'text/javascript',
    }

    def translate_path(self, path):
        current = super().translate_path(path)
        if previous is None or Path(current).exists():
            return current
        # Cover the directory swap, then allow open tabs to finish lazy loads
        # using the exact hashed URL from their previous Cocos resource graph.
        relative = Path(current).relative_to(directory)
        if not directory.exists() or re.search(r'\.[0-9a-f]{5,}\.', relative.name):
            old = previous / relative
            if old.is_file() or old == previous and old.is_dir():
                return str(old)
        return current

class PreviewServer(ThreadingHTTPServer):
    # A chapter starts several parallel asset requests per browser. The standard
    # server's queue of five refused connections during concurrent reviews.
    request_queue_size = 128

with PreviewServer(('127.0.0.1', args.port), partial(PreviewHandler, directory=str(directory))) as server:
    print(f'Local game: http://127.0.0.1:{server.server_port}/', flush=True)
    server.serve_forever()
