#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Собирает assets/js/tests.js из выверенных вопросов, терминов и состава билетов,
а также запускает сборку блока «Слитые» (assets/js/leak.js).

Источники:
  tools/questions_authored.json — вопросы с 4 вариантами (лёгкий уровень);
  tools/hard_variants.json      — наборы для хардкора (общее предложение,
                                  отличаются только ключевые слова);
  tools/terms.json              — банк терминов: 4 определения, одно верное;
  tools/questions_source.json   — карта «билет → вопрос» (собрана из data.js);
  tools/leak_source.json + tools/leak_variants.json — блок «Слитые» (build_leak.py).

Запуск:  python tools/build_tests.py
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'questions_authored.json')
MAP = os.path.join(ROOT, 'tools', 'questions_source.json')
HARD = os.path.join(ROOT, 'tools', 'hard_variants.json')
TERMS = os.path.join(ROOT, 'tools', 'terms.json')
OUT = os.path.join(ROOT, 'assets', 'js', 'tests.js')


def fail(msg):
    print('ОШИБКА: ' + msg, file=sys.stderr)
    sys.exit(1)


def load(path):
    with open(path, encoding='utf-8') as f:
        return json.load(f)


def join_sentence(lead, tail, variant):
    """Склеивает общее начало, отличающуюся часть и общий хвост в одно предложение."""
    lead = lead.strip()
    tail = tail.strip()
    text = lead + ' ' + variant.strip()
    if tail:
        if tail[0] in '.,:;!?)]»':
            text += tail
        else:
            text += ' ' + tail
    return text


def make_hard(items, questions):
    hard = {}
    for it in items:
        qid = it['id']
        if qid not in questions:
            fail('хардкор: неизвестный вопрос ' + qid)
        if qid in hard:
            fail('хардкор: дубликат ' + qid)
        variants = [v.strip() for v in it['v']]
        if len(variants) != 4:
            fail('%s: в хардкоре нужно 4 варианта, а не %d' % (qid, len(variants)))
        if len(set(variants)) != 4:
            fail('%s: варианты хардкора повторяются' % qid)
        # Авторское соглашение: правильный вариант записан первым (c = 0).
        opts = [join_sentence(it['lead'], it['tail'], v) for v in variants]
        if len(set(opts)) != 4:
            fail('%s: после склейки варианты хардкора совпали' % qid)
        hard[qid] = {
            'o': opts,
            'c': 0,
            'lead': it['lead'].strip(),
            'tail': it['tail'].strip(),
            'v': variants,
        }
    missing = set(questions) - set(hard)
    if missing:
        fail('нет хардкорных наборов для: ' + ', '.join(sorted(missing)))
    return hard


def make_terms(items):
    terms = []
    seen_id = set()
    seen_term = set()
    for it in items:
        tid = it['id']
        if tid in seen_id:
            fail('термины: дубликат id ' + tid)
        seen_id.add(tid)
        name = it['t'].strip()
        if name.lower() in seen_term:
            fail('термины: дубликат термина ' + name)
        seen_term.add(name.lower())
        opts = [o.strip() for o in it['o']]
        if len(opts) != 4:
            fail('%s: у термина нужно 4 определения, а не %d' % (tid, len(opts)))
        if len(set(opts)) != 4:
            fail('%s: определения термина повторяются' % tid)
        if not (0 <= it['c'] < 4):
            fail('%s: неверный индекс правильного определения' % tid)
        terms.append({
            'id': tid,
            't': name,
            'o': opts,
            'c': it['c'],
            'e': it.get('e', '').strip(),
        })
    return terms


def length_report(hard, terms):
    """Предупреждает, если правильный вариант заметно длиннее остальных."""
    print('\nПроверка длины правильного варианта:')
    bad = []
    for qid, h in hard.items():
        lens = [len(o) for o in h['o']]
        correct = lens[h['c']]
        other = max(lens[i] for i in range(4) if i != h['c'])
        if correct > other + 12:
            bad.append(('хардкор ' + qid, correct, other))
    for t in terms:
        lens = [len(o) for o in t['o']]
        correct = lens[t['c']]
        other = max(lens[i] for i in range(4) if i != t['c'])
        if correct > other + 10:
            bad.append(('термин ' + t['t'], correct, other))
    if not bad:
        print('  ок: правильный вариант не выделяется длиной')
        return
    print('  ВНИМАНИЕ, правильный вариант длиннее остальных:')
    for name, correct, other in bad[:20]:
        print('    %-24s %3d против %3d' % (name, correct, other))
    if len(bad) > 20:
        print('    ... и ещё %d' % (len(bad) - 20))


def main():
    items = load(SRC)
    source = load(MAP)
    hard_items = load(HARD)
    term_items = load(TERMS)

    questions = {}
    for it in items:
        qid = it['id']
        if qid in questions:
            fail('дубликат id: ' + qid)
        if it['s'] not in ('gvs', 'lvs'):
            fail('%s: неизвестный предмет %r' % (qid, it['s']))
        opts = it['o']
        if len(opts) != 4:
            fail('%s: нужно ровно 4 варианта, а не %d' % (qid, len(opts)))
        if len(set(opts)) != 4:
            fail('%s: варианты повторяются' % qid)
        if not (0 <= it['c'] < 4):
            fail('%s: неверный индекс правильного ответа' % qid)
        questions[qid] = {
            's': it['s'],
            'q': it['q'].strip(),
            'o': opts,
            'c': it['c'],
            'e': it.get('e', '').strip(),
        }

    source_ids = {it['id'] for it in source}
    missing = source_ids - set(questions)
    extra = set(questions) - source_ids
    if missing:
        fail('нет вопросов для: ' + ', '.join(sorted(missing)))
    # Вопросы вне билетов (протоколы, блокчейн, семантика) — бонусный банк:
    # они не входят в билеты, но доступны в режиме «Свой билет».
    for qid in extra:
        questions[qid]['bonus'] = True

    hard = make_hard(hard_items, questions)
    for qid, h in hard.items():
        questions[qid]['hard'] = h

    terms = make_terms(term_items)

    tickets = {}
    for it in source:
        for ref in it['refs']:
            tickets.setdefault(ref['ticket'], {})[ref['idx']] = it['id']

    ticket_list = []
    for tid, slots in tickets.items():
        if len(slots) != 10:
            fail('билет %s: %d вопросов вместо 10' % (tid, len(slots)))
        row = {
            'id': tid,
            'title': 'Билет ' + tid,
            'lvs': [slots[i] for i in range(5)],
            'gvs': [slots[i] for i in range(5, 10)],
        }
        ticket_list.append(row)

    # Порядок как в исходных данных: 14, 17, 20, 21, 23, 26, 26v2, 31, 33, 33v2.
    order = ['14', '17', '20', '21', '23', '26', '26v2', '31', '33', '33v2']
    ticket_list.sort(key=lambda t: order.index(t['id']) if t['id'] in order else 99)

    data = {'questions': questions, 'tickets': ticket_list, 'terms': terms}
    js = ('/* Сгенерировано tools/build_tests.py — не редактировать вручную. */\n'
          'window.TICKET_TESTS = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')

    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)

    lvs = sum(1 for q in questions.values() if q['s'] == 'lvs')
    gvs = len(questions) - lvs
    print('OK: вопросов %d (ГВС %d, ЛВС %d), хардкорных наборов %d, терминов %d, билетов %d, файл %.1f КБ'
          % (len(questions), gvs, lvs, len(hard), len(terms), len(ticket_list),
             len(js.encode('utf-8')) / 1024))
    length_report(hard, terms)

    # Блок «Слитые» (assets/js/leak.js) собирается из leak_source.json + leak_variants.json.
    import build_leak
    build_leak.build()


if __name__ == '__main__':
    main()
