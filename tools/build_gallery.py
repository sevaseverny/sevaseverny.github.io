#!/usr/bin/env python3
"""Собирает галерею и контакты в index.html из data/portfolio.json.

Правило: ряд = 1..3 блока одинаковой высоты на всю ширину.
  блок-картинка: ширина ряда ~ w/h
  блок-стопка (2-3 картинки друг над другом): пропорция 1/сумма(h/w),
  высота картинки в стопке ~ h/w.
Доли считаются в процентах с двумя знаками.
"""
import re, json, os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NL = '\r\n'

def pct(x): return ('%.2f' % x).rstrip('0').rstrip('.')

def video_poster(src):
    """Постер для видео (кадр почти из конца ролика), чтобы пока видео грузится, был не чёрный прямоугольник.
    Лежит рядом: videos/<имя>.poster.jpg; создаётся при сборке, если нет (нужен opencv-python; без него постера просто не будет)."""
    rel = os.path.splitext(src)[0] + '.poster.jpg'
    path = os.path.join(ROOT, rel)
    if os.path.exists(path) and os.path.getmtime(path) >= os.path.getmtime(os.path.join(ROOT, src)):
        return rel
    try:
        import cv2
        cap = cv2.VideoCapture(os.path.join(ROOT, src))
        n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)); fps = cap.get(cv2.CAP_PROP_FPS) or 25
        cap.set(cv2.CAP_PROP_POS_FRAMES, max(0, n - 1 - int(fps * 0.2)))
        ok, fr = cap.read()
        if not ok:
            cap.set(cv2.CAP_PROP_POS_FRAMES, 0); ok, fr = cap.read()
        cap.release()
        if not ok: return None
        h, w = fr.shape[:2]
        if w > 1280: fr = cv2.resize(fr, (1280, round(h * 1280 / w)), interpolation=cv2.INTER_AREA)
        cv2.imwrite(path, fr, [cv2.IMWRITE_JPEG_QUALITY, 75])
        return rel
    except Exception:
        return rel if os.path.exists(path) else None

def img_html(it, style, ind):
    if it['src'].startswith('videos/'):   # зацикленное видео без звука, не входит в лайтбокс
        poster = video_poster(it['src'])
        pattr = ' poster="/%s"' % poster if poster else ''
        return '%s<div class="vwrap" style="%s"><video src="/%s"%s autoplay loop muted playsinline preload="auto" disablepictureinpicture></video></div>' % (ind, style, it['src'], pattr)
    if it['src'].endswith('-anim.svg'):   # векторная анимация от прокрутки: svg вставляется в страницу, не входит в лайтбокс
        svg = open(os.path.join(ROOT, it['src']), encoding='utf-8').read().strip()
        return '%s<div class="vwrap anim" style="%s">%s</div>' % (ind, style, svg.replace('\n', ''))
    idattr = ' id="%s"' % it['id'] if it.get('id') else ''
    return '%s<a%s rel="fb_group" href="/%s" style="%s"><img class="image" src="/%s"></a>' % (ind, idattr, it['src'], style, it['src'])

def aspect(it):
    if 'stack' in it:
        return 1.0 / sum(i['h'] / i['w'] for i in it['stack'])
    return it['w'] / it['h']

def lin(a, b):
    """ширина как calc(a% + b*отступ): отступ --g входит в расчёт, при --g:0 получается обычный процент"""
    if abs(b) < 1e-9: return 'calc(%s%%)' % pct(a)
    return 'calc(%s%% + %s * var(--g))' % (pct(a), ('%.4f' % b).rstrip('0').rstrip('.'))

def row_html(items, first):
    """Ряд с отступом g между колонками, внутри колонки и по краям (--g, на странице задаётся из админки).
    Высота ряда H делает ширину W (содержимое контейнера) и отступы одинаковыми для всех колонок:
      картинка: w = a*H;  стопка из m картинок: w = (H-(m-1)g)/t, t = сумма h/w в ней;
      W = сумма w + (k-1)g  =>  H = (W + g*P)/S,  S = сумма a + сумма 1/t,  P = сумма (m-1)/t - (k-1)."""
    k = len(items)
    S = P = 0.0
    for it in items:
        if 'stack' in it:
            t = sum(i['h'] / i['w'] for i in it['stack']); S += 1 / t; P += (len(it['stack']) - 1) / t
        else:
            S += it['w'] / it['h']
    P -= (k - 1)
    out = ['  <div%s class="container">' % (' id="first"' if first else '')]
    for it in items:
        if 'stack' in it:
            st = it['stack']; t = sum(i['h'] / i['w'] for i in st); m = len(st)
            ws = 'width:' + lin(100 / (S * t), P / (S * t) - (m - 1) / t)
            out.append('    <div class="vcontainer" style="%s">' % ws)
            for i in st:
                f = i['h'] / i['w'] / t
                hs = 'height:calc((100%% - %d * var(--g)) * %s)' % (m - 1, ('%.5f' % f).rstrip('0').rstrip('.'))
                out.append(img_html(i, hs, '      '))
            out.append('    </div>')
        else:
            a = it['w'] / it['h']
            out.append(img_html(it, 'width:' + lin(100 * a / S, a * P / S), '    '))
    out.append('  </div>')
    return out

def contacts_html(cs):
    out = []
    for c in cs:
        p = '<p class="contacts">%s</p>' % html.escape(c['text'], quote=False)
        if c.get('href'):
            out += ['      <a href="%s">' % html.escape(c['href']), '        ' + p, '      </a>']
        else:
            out.append('      ' + p)
    return out

def replace_between(s, start, end, lines, fallback):
    block = start + NL + NL.join(lines) + NL + '  ' + end
    if start in s:
        return re.sub(re.escape(start) + r'.*?' + re.escape(end), lambda m: block, s, flags=re.S)
    return fallback(s, block)

def main():
    d = json.load(open(os.path.join(ROOT, 'data/portfolio.json'), encoding='utf-8'))
    path = os.path.join(ROOT, 'index.html')
    s = open(path, encoding='utf-8', newline='').read()
    rows = []
    gap = int(d.get('gap', 0)); bg = d.get('bg', '#000000')
    rows.append('  <style>:root{--g:%dpx;--bg:%s}</style>' % (gap, bg))   # отступ и его цвет из админки
    for n, r in enumerate(d['rows']): rows += row_html(r, n == 0)
    def fb_gallery(s, block):
        a = s.index('<div id="first"'); b = s.index('<div id="other"')
        return s[:a] + block + NL + '  ' + s[b:]
    s = replace_between(s, '<!-- gallery:start -->', '<!-- gallery:end -->', rows, fb_gallery)
    def fb_contacts(s, block):
        m = re.search(r'(<div id="contacts">)(.*?)(\r?\n    </div>\r?\n    <div id="logoblock">)', s, re.S)
        return s[:m.start(2)] + NL + '      ' + block + s[m.start(3):]
    s = replace_between(s, '<!-- contacts:start -->', '<!-- contacts:end -->', contacts_html(d['contacts']), fb_contacts)
    s = re.sub(r'<div id="contacts"[^>]*>', '<div id="contacts" style="--n:%d">' % len(d['contacts']), s, count=1)   # число строк для центрирования группы
    open(path, 'w', encoding='utf-8', newline='').write(s)
    print('built', len(d['rows']), 'rows')

if __name__ == '__main__':
    main()
