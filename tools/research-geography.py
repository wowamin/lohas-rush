"""Read public first-party pages; keep raw research outside application assets.

Run: python tools/research-geography.py
No geocoding is inferred from an address or a map viewport.
"""
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
import hashlib
import json
import re
import urllib.parse
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / '.test-artifacts/geography-research'
OUT.mkdir(parents=True, exist_ok=True)

class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.links, self.frames, self.text = [], [], []
        self.ignore = 0
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag in ('script', 'style'):
            self.ignore += 1
        if tag == 'a' and attrs.get('href'):
            self.links.append(attrs['href'])
        if tag == 'iframe' and attrs.get('src'):
            self.frames.append(attrs['src'])

    def handle_data(self, data):
        if not self.ignore and data.strip():
            self.text.append(data.strip())

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.ignore = max(0, self.ignore - 1)

def download(url):
    parts = urllib.parse.urlsplit(url)
    url = urllib.parse.urlunsplit((parts.scheme, parts.netloc, urllib.parse.quote(urllib.parse.unquote(parts.path)), parts.query, ''))
    return urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'LohasRush-GeographyAudit/1.0'}), timeout=45).read()

def main():
    home = Page(download('https://happy-life-group.com/').decode('utf-8'))
    urls = sorted(set(u for u in home.links if ('happy-life-group.com/' in u and any(k in urllib.parse.unquote(u) for k in ['facility-', 'center', '日照中心', '/dahe/', '/contact/', '/home-', '/transport']))))
    def read(url):
        try:
            raw = download(url)
            page = Page(raw.decode('utf-8'))
            name = re.search(r'<title>(.*?)</title>', raw.decode('utf-8'), re.S)
            body = '\n'.join(page.text)
            # The marker tuple following !2m3!1s is distinct from viewport !2d/!3d.
            markers = []
            for frame in page.frames:
                markers += [{'latitude': float(lat), 'longitude': float(lon), 'iframeUrl': frame}
                            for lat, lon in re.findall(r'!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)', frame)]
            key = hashlib.sha256(url.encode()).hexdigest()[:12]
            (OUT / (key + '.html')).write_bytes(raw)
            return {'url': url, 'title': name.group(1) if name else '', 'sha256': hashlib.sha256(raw).hexdigest(),
                    'frames': page.frames, 'markers': markers, 'tail': body[-3500:]}
        except Exception as e:
            return {'url': url, 'error': str(e)}
    with ThreadPoolExecutor(max_workers=5) as pool:
        pages = list(pool.map(read, urls))
    (OUT / 'pages.json').write_text(json.dumps(pages, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'pages':len(pages),'errors':[p for p in pages if 'error' in p],'output':str(OUT/'pages.json')},ensure_ascii=False))

if __name__ == '__main__':
    main()
