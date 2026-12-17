#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Собирает assets/js/leak.js — блок «Слитые» (47 билетов из styled_combined.pdf).

Источники:
  tools/leak_source.json   — вопросы, полные ответы и картинки по билетам;
  tools/leak_variants.json — варианты для «Лёгкого» (e) и «Хардкора» (h),
                             правильный вариант всегда первый (индекс 0).

Запуск: python tools/build_leak.py  (или автоматически из build_tests.py)
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'leak_source.json')
VAR = os.path.join(ROOT, 'tools', 'leak_variants.json')
OUT = os.path.join(ROOT, 'assets', 'js', 'leak.js')
IMG_DIR = os.path.join(ROOT, 'assets', 'img', 'leak')


def fail(msg):
    print('ОШИБКА (слитые): ' + msg, file=sys.stderr)
    sys.exit(1)


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def build():
    src = load(SRC)
    var = load(VAR)
    img_files = set(os.listdir(IMG_DIR)) if os.path.isdir(IMG_DIR) else set()

    tickets = []
    total = 0
    img_used = 0
    seen_ids = set()
    hard_spread = []
    easy_spread = []

    for t in src['tickets']:
        tid = str(t['id'])
        items = []
        for it in t['items']:
            qid = 'L%s_%d' % (tid, it['n'])
            if qid in seen_ids:
                fail('дубликат id ' + qid)
            seen_ids.add(qid)
            q = it['q'].strip()
            a = it['a'].strip()
            if not q:
                fail(qid + ': пустой вопрос')
            if not a:
                fail(qid + ': пустой ответ')
            v = var.get(qid)
            if not v:
                fail(qid + ': нет вариантов')
            key = v['k'].strip()
            e = [x.strip() for x in v['e']]
            h = [x.strip() for x in v['h']]
            for name, opts in (('лёгкий', e), ('хардкор', h)):
                if len(opts) != 4:
                    fail('%s: в уровне «%s» %d вариантов вместо 4' % (qid, name, len(opts)))
                if len(set(opts)) != 4:
                    fail('%s: в уровне «%s» варианты повторяются' % (qid, name))
                if opts[0] != key:
                    fail('%s: правильный вариант в уровне «%s» не первый' % (qid, name))
            imgs = []
            for im in it.get('imgs', []):
                if im not in img_files:
                    fail('%s: нет файла картинки %s' % (qid, im))
                imgs.append(im)
            img_used += len(imgs)
            hl = [len(x) for x in h]
            el = [len(x) for x in e]
            hard_spread.append((max(hl) - min(hl), max(hl) / max(1, min(hl)), qid))
            easy_spread.append((max(el) - min(el), qid))
            items.append({
                'id': qid,
                'n': it['n'],
                'q': q,
                'a': a,
                'k': key,
                'e': e,
                'h': h,
                'imgs': imgs,
            })
        if not items:
            fail('билет %s пуст' % tid)
        tickets.append({'id': tid, 'title': 'Билет ' + tid, 'items': items})
        total += len(items)

    # Билеты по возрастанию номера (как в PDF: 1, 2, 4, 6 … 52).
    tickets.sort(key=lambda x: int(x['id']))
    data = {'tickets': tickets}
    js = ('/* Сгенерировано tools/build_leak.py — не редактировать вручную. */\n'
          'window.LEAK_TESTS = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)

    print('OK (слитые): билетов %d, вопросов %d, картинок привязано %d, файл %.1f КБ'
          % (len(tickets), total, img_used, len(js.encode('utf-8')) / 1024))
    hard_spread.sort(reverse=True)
    bad = [x for x in hard_spread if x[0] > 45 and x[1] > 1.35]
    print('  хардкор: разброс длины вариантов >45 симв. и >35%% — %d вопросов' % len(bad))
    for d, r, qid in bad[:12]:
        print('    %-7s разброс %d (x%.2f)' % (qid, d, r))
    easy_spread.sort(reverse=True)
    print('  лёгкий: худший разброс длины %d (%s)' % (easy_spread[0][0], easy_spread[0][1]) if easy_spread else '')
    return len(tickets), total


if __name__ == '__main__':
    build()
