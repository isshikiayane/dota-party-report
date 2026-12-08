"""Live read-only function smoke. Run only with explicit live-call authorization."""
from pathlib import Path
import subprocess
import json
import re
from datetime import datetime, timezone, timedelta
import sys
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'tests/release-preflight-20260930'
NODE = ROOT / 'runtime/node.exe'
CLI = r'C:\Users\ocean\AppData\Roaming\npm\node_modules\@cloudbase\cli\bin\tcb'
ENV = 'travel-d1g72cksx1d28d676'

def invoke(name, payload):
    request = OUT / (name + '-request.json')
    request.write_text(json.dumps(payload), encoding='utf-8')
    windows_request = subprocess.check_output(['wslpath', '-w', str(request)], text=True).strip()
    result = subprocess.run([str(NODE), CLI, '-e', ENV, 'fn', 'invoke', 'dotaReport', '-d', '@' + windows_request, '--json'],
                            cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=120)
    plain = re.sub(r'\x1b\[[0-9;]*m', '', result.stdout)
    decoder = json.JSONDecoder()
    parsed = None
    for match in re.finditer(r'(?m)^\s*\{', plain):
        try:
            value, _ = decoder.raw_decode(plain[match.start():].lstrip())
            parsed = value
            break
        except ValueError:
            pass
    if parsed is None:
        # Keep diagnostic lines only, redact likely authentication material.
        diagnostic = re.sub(r'(AKID[A-Za-z0-9]+|(?:secret|token|api[_-]?key)\s*[:=]\s*\S+)', '[REDACTED]', result.stderr + '\n' + plain, flags=re.I)
        record = {'name': name, 'status': 'BLOCKED', 'exitCode': result.returncode, 'diagnostic': diagnostic[-1500:]}
        (OUT / (name + '-summary.json')).write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding='utf-8')
        print(json.dumps(record, ensure_ascii=False), flush=True)
        return None
    (OUT / (name + '-response.json')).write_text(json.dumps(parsed, ensure_ascii=False, indent=2), encoding='utf-8')
    # CLI JSON normally wraps the business result in FunctionResult or RetMsg.
    body = parsed
    for _ in range(5):
        if isinstance(body, str):
            try: body = json.loads(body)
            except ValueError: break
        elif isinstance(body, dict) and 'code' not in body:
            key = next((key for key in ['FunctionResult', 'RetMsg', 'result', 'Response', 'data'] if key in body), None)
            if key is None: break
            body = body[key]
        else: break
    status = 'PASS' if isinstance(body, dict) and body.get('code') == 0 and result.returncode == 0 else 'FAIL'
    record = {'name': name, 'status': status, 'exitCode': result.returncode, 'businessCode': body.get('code') if isinstance(body, dict) else None,
              'message': body.get('message') if isinstance(body, dict) else 'Unrecognized response shape'}
    if isinstance(body, dict):
        data = body.get('data') or {}
        record.update({'members': len(data.get('ids', [])), 'records': len(data.get('matches', [])),
                       'analysisVersion': data.get('analysisVersion'), 'dataKeys': list(data)})
    (OUT / (name + '-summary.json')).write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(record, ensure_ascii=False), flush=True)
    return body if status == 'PASS' else None

def unwrap(parsed):
    for _ in range(6):
        if isinstance(parsed, str):
            parsed = json.loads(parsed)
        elif isinstance(parsed, dict) and 'code' not in parsed:
            key = next((key for key in ['FunctionResult', 'RetMsg', 'result', 'Response', 'data'] if key in parsed), None)
            if key is None: break
            parsed = parsed[key]
        else: break
    return parsed

if __name__ == '__main__':
    if '--features' not in sys.argv:
        invoke('live-report-two', {'accountIds': ['185716598', '247356648'], 'refresh': False})
    else:
        ids = ['185716598', '247356648']
        report = unwrap(json.loads((OUT / 'live-report-two-response.json').read_text(encoding='utf-8')))['data']
        shared = [match for match in report['matches'] if all(account in match['players'] for account in ids) and match['players'][ids[0]].get('radiant') == match['players'][ids[1]].get('radiant')]
        shared.sort(key=lambda match: match['start_time'], reverse=True)
        selected = [str(match['match_id']) for match in shared[:50]]
        losses = [str(match['match_id']) for match in shared if match['players'][ids[0]].get('radiant') != match.get('radiant_win')][:5]
        five = invoke('live-report-five', {'accountIds': ids + ['932016997', '404405754', '171797039'], 'refresh': False})
        if selected:
            invoke('live-single-review', {'mode': 'match', 'accountIds': ids, 'matchId': selected[0]})
        if losses:
            invoke('live-blame', {'mode': 'blame', 'accountIds': ids, 'matchIds': losses})
        for offset in range(0, len(selected), 5):
            response = invoke('live-analysis-' + str(offset // 5 + 1), {'mode': 'analysis', 'accountIds': ids, 'matchIds': selected[offset:offset+5]})
            if response is None:
                print('Stopping further analysis calls after failed batch.', flush=True)
                break
