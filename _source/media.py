"""Responsive sources for reviewed pictures. Keep original links and no-JS fallbacks."""
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def variants():
    images = json.loads((ROOT / "_source/sizes.json").read_text(encoding="utf-8"))
    for url, info in images.items():
        source = ROOT / url[1:]
        if not source.is_file() or hashlib.sha256(source.read_bytes()).hexdigest() != info["digest"]:
            raise ValueError("Refresh the image variants for " + url)
        for w, file in info["images"].items():
            if file != f'/assets/sizes/{info["digest"][:14]}-{int(w)}.webp' or not (ROOT / file[1:]).is_file():
                raise ValueError("Missing or mismatched image variant " + file)
    return images


def optimize(html, path, images):
    def decorate(match):
        tag, src = match.group(0), match[1]
        if src not in images:
            return tag
        info = images[src]
        sizes = info["images"]
        attrs = []
        if ' width="' not in tag:
            attrs.append(f'width="{info["width"]}" height="{info["height"]}"')
        if ' loading="' not in tag and ' fetchpriority=' not in tag:
            if path == '/' or ('title.png' not in src and path.startswith('/games/') and path.count('/') >= 3):
                attrs.append('loading="lazy"')
        if '224' in sizes:
            attrs.append(f'data-thumb="{sizes["224"]}"')
        if src.startswith('/assets/broken-symmetry/'):
            # Only the small archive date cards use thumbnails. The day pages link full size.
            if path == '/devlog/broken-symmetry/':
                attrs.append(f'srcset="{sizes["320"]}"')
        elif 'width="120"' in tag:
            attrs.append(f'srcset="{sizes["320"]}"')
        elif src.endswith('highlands.webp'):
            attrs.append(f'srcset="{sizes["1120"]} 1120w, {sizes["1600"]} 1600w, {src} 2079w" sizes="100vw"')
        elif src.endswith('/hero.webp'):
            attrs.append(f'srcset="{sizes["1920"]} 1920w, {src} 3000w" sizes="100vw"')
        elif src.endswith('/title.png'):
            attrs.append(f'srcset="{sizes["680"]} 680w, {src} 1226w" sizes="(max-width: 760px) 64vw, 34vw"')
        elif '760' in sizes:
            large = sizes.get('1280', src)
            attrs.append(f'srcset="{sizes["760"]} 760w, {large} {1280 if "1280" in sizes else info["width"]}w" '
                         'sizes="(max-width:760px) 90vw, (max-width:1500px) 43vw, 640px"')
        else:
            width = max(sizes, key=int, default=None)
            if width:
                layout = '90vw, 1200px' if path.startswith('/games/') else '90vw, 520px'
                attrs.append(f'srcset="{sizes[width]} {width}w, {src} {info["width"]}w" sizes="(max-width:760px) {layout}"')
        return tag[:-1] + ' ' + ' '.join(attrs) + '>' if attrs else tag

    html = re.sub(r'<img\b[^>]*? src="([^"]+)"[^>]*>', decorate, html)
    for source in re.findall(r'<source media="[^"]+" srcset="([^"]+)"', html):
        choices = images.get(source, {}).get('images', {})
        if '820' in choices and '960' in choices:
            html = html.replace(f'srcset="{source}"',
                                f'srcset="{choices["820"]} 820w, {choices["960"]} 960w, {source} 1438w" '
                                'sizes="(max-width:480px) 410px, 760px"')
    return html
