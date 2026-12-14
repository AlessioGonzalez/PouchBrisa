"""Generate offline HTML for the limited Markdown used in docs/informe.md."""
import base64
import html
from pathlib import Path
import re

docs = Path(__file__).resolve().parents[1] / 'docs'
text = (docs/'informe.md').read_text()
css = (docs/'estilo.css').read_text()


def local(name):
    path = (docs/name).resolve()
    if docs not in path.parents:
        raise ValueError(name)
    return path.read_bytes()


def data(name, mime):
    return 'data:' + mime + ';base64,' + base64.b64encode(local(name)).decode()


def link(match):
    title, url = match.groups()
    if url.startswith('https://'):
        return f'<a href="{url}">{title}</a>'
    if url.endswith('.png'):
        return f'<a href="{data(url, "image/png")}">{title}</a>'
    mime = 'text/csv' if url.endswith('.csv') else 'text/plain'
    return f'<a download="{Path(url).name}" href="{data(url, mime)}">{title}</a>'


def inline(s):
    s = html.escape(s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    return re.sub(r'\[([^\]]+)\]\(([^)]+)\)', link, s)


blocks = text.strip().split('\n\n')
title = html.escape(blocks[0][2:])
meta = ''.join('<span>'+inline(m)+'</span>' for m in blocks[1].split(' · '))
caption, image = re.fullmatch(r'!\[(.+)\]\((.+)\)', blocks[2]).groups()
figure = data(image, 'image/png' if image.endswith('.png') else 'image/svg+xml')
toc, main = [], []
for block in blocks[3:]:
    if block.startswith('## '):
        if main:
            main.append('</section>')
        name = inline(block[3:])
        anchor = 's'+str(len(toc))
        toc.append(f'<li><a href="#{anchor}">{name}</a></li>')
        kind = 'abstract' if name == 'Resumen' else 'section'
        main.append(f'<section class="{kind}" id="{anchor}"><h2>{name}</h2>')
    elif block.startswith('### '):
        main.append('<h3>'+inline(block[4:])+'</h3>')
    elif block.startswith('```'):
        main.append('<pre><code>'+html.escape('\n'.join(block.splitlines()[1:-1]))+'</code></pre>')
    elif all(re.match(r'\d+\. ', line) for line in block.splitlines()):
        items = ''.join('<li>'+inline(re.sub(r'^\d+\. ', '', line))+'</li>' for line in block.splitlines())
        main.append('<ol>'+items+'</ol>')
    elif block.startswith('|'):
        main.append('<div class="tbl"><table>')
        for i, line in enumerate(block.splitlines()):
            if i == 1:
                continue
            tag = 'th' if i == 0 else 'td'
            cells = ''.join(f'<{tag}>{inline(v.strip())}</{tag}>' for v in line.strip('|').split('|'))
            main.append('<tr>'+cells+'</tr>')
        main.append('</table></div>')
    else:
        main.append('<p>'+inline(block)+'</p>')
main.append('</section>')
page = f'''<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title><meta name="color-scheme" content="light dark"><style>{css}</style></head>
<body><header class="hero"><div class="hero-in"><p class="kicker">Informe técnico replicable</p>
<h1>{title}</h1><p class="meta">{meta}</p>
<figure><img alt="{caption}" src="{figure}"><figcaption>{caption}</figcaption></figure>
<p><a href="index.html">← Página de PouchBrisa</a> · <a href="#s3">Métodos e instalación</a> · <a href="#s4">Resultados</a> · <a href="#s10">Descargar datos</a></p>
</div></header><div class="wrap"><nav class="toc"><details open><summary>Índice</summary>
<ol>{''.join(toc)}</ol></details></nav><main>{''.join(main)}</main></div>
<footer><a href="index.html">PouchBrisa</a> · Alessio Gonzalez · 2026 · MIT</footer></body></html>'''
(docs/'informe.html').write_text(page)
