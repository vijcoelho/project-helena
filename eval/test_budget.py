"""Tests the budget report's reading of transcripts, no LLM: one API call counted once, subagents listed by model.

    python eval/test_budget.py
"""
import json, os, pathlib, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'helena'))
import history

call = lambda mid, model, read: json.dumps({'type': 'assistant', 'timestamp': '2026-10-09T10:00:00Z', 'cwd': 'C:/dev/shop', 'message': {
    'id': mid, 'model': model, 'content': [], 'usage': {'input_tokens': 10, 'cache_read_input_tokens': read, 'output_tokens': 5}}})

with tempfile.TemporaryDirectory() as tmp:
    tmp = pathlib.Path(tmp)
    history.PROJECTS = tmp / '.claude' / 'projects'
    sub = history.PROJECTS / 'shop' / 's1' / 'subagents'
    sub.mkdir(parents=True)
    # Claude Code writes one line per content block of the same call, each with the same usage
    (history.PROJECTS / 'shop' / 's1.jsonl').write_text('\n'.join([call('m1', 'claude-opus-5-5', 1000)] * 3 + [call('m2', 'claude-opus-5-5', 2000)]))
    (sub / 'agent-a1.jsonl').write_text('\n'.join([call('w1', 'claude-haiku-5-5', 150000)] * 2 + [call('w2', 'claude-haiku-5-5', 50000)]))
    (sub / 'agent-a1.meta.json').write_text(json.dumps({'agentType': 'scout', 'description': 'find the routes', 'model': 'haiku', 'effort': 'max'}))

    main, = history.sessions(7)
    assert [u['read'] for u in main['usage']] == [1000, 2000], main['usage']
    worker, = history.subagents(7)
    assert len(worker['usage']) == 2 and worker['meta']['effort'] == 'max', worker

    out = subprocess.run([sys.executable, str(ROOT / 'helena' / 'budget.py')], capture_output=True, text=True, encoding='utf-8',
                         env=dict(os.environ, USERPROFILE=str(tmp), HOME=str(tmp))).stdout
    assert '1 sessions, 3k tokens' in out, out
    line = next(l for l in out.splitlines() if l.strip().startswith('haiku-5-5'))
    assert line.split() == ['haiku-5-5', 'max', '1', '2', '200k', '1'], line  # 1 worker, 2 calls, 1 of them over 100k
    assert 'scout: find the routes' in out, out
    assert 'A worker starts at 150k of context' in out, out

    # ---- the context paid in full again, and why: a pause past the cache's life, a model switch. New content is not one
    import budget
    u = lambda minute, model, read, write=0, ttl=0: {'ts': f'2026-10-09T10:{minute:02}:00Z', 'model': model, 'ttl': ttl,
                                                     'input': 10, 'read': read, 'write': write, 'output': 5}
    got = budget.cache_breaks([
        u(0, 'opus', 0, 40000, ttl=300),      # the session starts: nothing to read yet
        u(1, 'opus', 40000, 60000),           # a 60k file came in: the 40k before it were read from the cache
        u(9, 'opus', 0, 100000),              # 8 minutes later, cache of 5: all of it again
        u(10, 'sonnet', 0, 100000),           # another model has its own cache
        u(11, 'sonnet', 100000, 500),
    ])
    assert got == [('pause', 100010), ('model', 100010)], got
    assert budget.cache_breaks([u(0, 'opus', 0, 40000, ttl=3600), u(9, 'opus', 40000)]) == [], 'a 1 hour cache read at 9 minutes'

    # ---- a file read twice counts once it was not edited in between; another part of it is not a repeat
    read = lambda i, **inp: (i, 'Read', {'file_path': 'a.js', **inp})
    again = budget.rereads([read(1), read(2), read(3, offset=100), (4, 'Edit', {'file_path': 'a.js'}), read(5), read(6)],
                           {1: 900, 2: 900, 3: 400, 5: 950, 6: 950})
    assert dict(again) == {'a.js': [900, 950]}, again

    # ---- a request = a human prompt up to the next one; a done line (events: green, audit: block) inside it joins it
    line = lambda kind, ts, **x: json.dumps({'type': kind, 'timestamp': ts, 'cwd': 'C:/dev/shop', **x})
    reply = lambda mid, ts, read: line('assistant', ts, message={'id': mid, 'model': 'claude-opus-5-5', 'content': [], 'usage': {
        'input_tokens': 10, 'cache_read_input_tokens': read, 'output_tokens': 5}})
    ask = lambda ts, text: line('user', ts, message={'content': text})
    shop = history.PROJECTS / 'shop'
    (shop / 'gA.jsonl').write_text('\n'.join([ask('2026-10-09T10:00:00Z', 'fix the cart'), reply('a1', '2026-10-09T10:01:00Z', 2985),
                                              ask('2026-10-09T10:05:00Z', 'now the footer'), reply('a2', '2026-10-09T10:06:00Z', 985)]))
    (shop / 'gB.jsonl').write_text('\n'.join([ask('2026-10-09T11:00:00Z', 'fix the cart'), reply('b1', '2026-10-09T11:01:00Z', 5985)]))
    helena = tmp / '.helena'
    helena.mkdir(exist_ok=True)
    (helena / 'events.jsonl').write_text(json.dumps({'ts': '2026-10-09T10:01:05', 'session': 'gA', 'kind': 'done'}) + '\n')
    (helena / 'audit.jsonl').write_text(json.dumps({'ts': '2026-10-09T11:01:30', 'session': 'gB', 'hook': 'done', 'decision': 'block'}) + '\n')
    report = lambda: subprocess.run([sys.executable, str(ROOT / 'helena' / 'budget.py'), '9999'], capture_output=True, text=True, encoding='utf-8',
                                    env=dict(os.environ, USERPROFILE=str(tmp), HOME=str(tmp))).stdout
    out = report()
    assert 'Requests checked by tests: 1 green, average 3k tokens (median 3k); 1 blocked at least once, average 6k tokens' in out, out
    (helena / 'events.jsonl').unlink()
    (helena / 'audit.jsonl').unlink()
    assert 'Requests checked' not in report()

    # ---- forked / resumed transcripts copy earlier message ids: must be counted once across files
    before_count = sum(len(s['usage']) for s in history.sessions(9999))
    (history.PROJECTS / 'shop' / 's1_fork.jsonl').write_text('\n'.join([
        call('m1', 'claude-opus-5-5', 1000),
        call('m2', 'claude-opus-5-5', 2000),
        call('m3', 'claude-opus-5-5', 4000),
    ]))
    all_s = list(history.sessions(9999))
    assert sum(len(s['usage']) for s in all_s) == before_count + 1, [s['usage'] for s in all_s]
    fork_s = next(s for s in all_s if s['id'] == 's1_fork')
    assert [u['read'] for u in fork_s['usage']] == [4000], fork_s['usage']
    (history.PROJECTS / 'shop' / 's1_fork.jsonl').unlink()

    # ---- cache-weighted effective input (1x fresh, 1.25x 5m write, 2x 1h write, 0.1x read)
    assert budget.equiv_input({'input': 100, 'write': 1000, 'read': 10000, 'ttl': 300}) == 2350.0
    assert budget.equiv_input({'input': 100, 'write': 1000, 'read': 10000, 'ttl': 3600}) == 3100.0
    assert 'Cache & effective cost:' in out and 'full-input-equiv tokens' in out, out
    assert out.index('Cache & effective cost:') < out.index('Per day:'), 'cache headline must appear at the top'

    # ---- cache read weight per model; haiku-5-5 over 100k prompt is 5x on the whole call
    eq = lambda model, read, write=0: budget.equiv_input({'model': model, 'input': 0, 'write': write, 'read': read, 'ttl': 300})
    assert eq('claude-opus-5-5', 10000) == 500.0
    assert eq('claude-sonnet-5-5', 10000) == 500.0
    assert eq('claude-fable-5-2', 10000) == 250.0
    assert eq('claude-mythos-5', 10000) == 250.0
    assert eq('claude-haiku-5-5', 10000, 1000) == 2250.0
    assert eq('claude-haiku-5-5', 100000, 1000) == 5 * (1250 + 10000), 'haiku-5-5 over 100k: 5x on all of it'
    assert eq('claude-sonnet-4-5', 10000) == 1000.0

    # ---- ToolSearch returns one tool_reference per tool: counted as loaded tools, not as 6000-char images
    res = lambda content: line('user', '2026-10-09T12:01:00Z', message={'content': [{'type': 'tool_result', 'tool_use_id': 'ts1', 'content': content}]})
    use = line('assistant', '2026-10-09T12:00:00Z', message={'id': 'ts0', 'model': 'claude-opus-5-5', 'usage': {'input_tokens': 10, 'output_tokens': 5},
                                                              'content': [{'type': 'tool_use', 'id': 'ts1', 'name': 'ToolSearch', 'input': {'query': 'select:x'}}]})
    (shop / 'gC.jsonl').write_text('\n'.join([use, res([{'type': 'tool_reference', 'tool_name': f'mcp__x__t{i}'} for i in range(11)])]))
    out = report()
    assert '11 tools loaded' in out, out
    assert not any('ToolSearch' in l and '66k' in l for l in out.splitlines()), out

print('PASS  test_budget')
