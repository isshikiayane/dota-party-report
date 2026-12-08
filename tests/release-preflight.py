"""Local release preparation. Does not upload, deploy, invoke cloud or publish."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import zipfile
import argparse
from datetime import datetime, timezone, timedelta

ROOT = Path(__file__).resolve().parents[1]
STAMP = datetime.now(timezone(timedelta(hours=8))).strftime('%Y%m%d')
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--output', type=Path, help='Separate evidence folder for this local candidate')
args = parser.parse_args()
OUT = args.output.resolve() if args.output else ROOT / 'tests' / ('release-preflight-' + STAMP)
OUT.mkdir(parents=True, exist_ok=True)
PROJECT = ROOT / 'wechat-miniprogram'
NODE = ROOT / 'runtime' / 'node.exe'
SUITES = ['regression', 'pre-release', 'second-round', 'cloudfunction-resilience', 'blame-analysis', 'party-power', 'cold-navigation', 'shared-reuse', 'shared-sync', 'hero-data', 'package-isolation']
EXPECTED = [18, 5, 8, 1, 5, 11, 6, 1, 1, 8, 1]
results = []
for suite, expected in zip(SUITES, EXPECTED):
    run = subprocess.run([str(NODE), 'tests/' + suite + '.cjs'], cwd=ROOT,
                         capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=90)
    (OUT / (suite + '.log')).write_text(run.stdout + run.stderr, encoding='utf-8')
    # Each suite prints a final JSON summary after diagnostic lines.
    decoder = json.JSONDecoder()
    summary = None
    for match in re.finditer(r'(?m)^\{', run.stdout):
        try:
            value, end = decoder.raw_decode(run.stdout[match.start():])
            if not run.stdout[match.start() + end:].strip():
                summary = value
        except ValueError:
            pass
    cases = (summary or {}).get('results', [])
    passed = (summary or {}).get('passed', sum(case.get('status') == 'PASS' for case in cases))
    failed = (summary or {}).get('failed', sum(case.get('status') == 'FAIL' for case in cases))
    results.append({'suite': suite, 'status': 'PASS' if run.returncode == 0 and passed == expected and failed == 0 else 'FAIL',
                    'passed': passed, 'failed': failed, 'exitCode': run.returncode})

checks = []
def check(name, condition, detail):
    checks.append({'name': name, 'status': 'PASS' if condition else 'FAIL', 'detail': detail})

sync = subprocess.run([str(NODE), 'scripts/sync-shared.cjs', '--check'], cwd=ROOT,
                      capture_output=True, text=True, encoding='utf-8', timeout=30)
check('generated shared sources', sync.returncode == 0, sync.stdout + sync.stderr)
hero_data = subprocess.run([str(NODE), 'scripts/update-hero-data.cjs', '--check'], cwd=ROOT,
                          capture_output=True, text=True, encoding='utf-8', timeout=30)
check('pinned hero snapshot provenance', hero_data.returncode == 0, hero_data.stdout + hero_data.stderr)

config = json.loads((PROJECT / 'project.config.json').read_text(encoding='utf-8'))
app = json.loads((PROJECT / 'miniprogram/app.json').read_text(encoding='utf-8'))
check('project entry', config.get('appid') == 'wxc25b98cfa024d00d' and config.get('miniprogramRoot') == 'miniprogram/' and config.get('cloudfunctionRoot') == 'cloudfunctions/', 'Open wechat-miniprogram/, not the desktop workspace root.')
check('domain validation', config.get('setting', {}).get('urlCheck') is True, 'Local setting only; does not prove backend domain configuration.')
check('component lazy injection', app.get('lazyCodeLoading') == 'requiredComponents', 'Load only the components needed by the current page.')
media_files = [file for file in (PROJECT / 'miniprogram').rglob('*') if file.is_file()
               and file.suffix.lower() in ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.bmp', '.ico', '.mp3', '.wav', '.aac', '.m4a', '.ogg', '.flac']]
media_bytes = sum(file.stat().st_size for file in media_files)
check('bundled image and audio budget', media_bytes <= 200 * 1024,
      {'bytes': media_bytes, 'limitBytes': 200 * 1024, 'files': len(media_files)})
check('page companions', all((PROJECT / 'miniprogram' / (page + '.' + ext)).is_file() for page in app['pages'] for ext in ['js', 'json', 'wxml', 'wxss']), app['pages'])
client_config = (PROJECT / 'miniprogram/config.js').read_text(encoding='utf-8')
check('first release share code', bool(re.search(r'shareCodeAsset:\s*""', client_config)) and not (PROJECT / 'miniprogram/assets/miniprogram-code.jpg').exists(), 'Empty formal code is intentional for first release; no preview QR is packaged.')

files = sorted((PROJECT / 'miniprogram').rglob('*'))
files = [file for file in files if file.is_file()]
files += [PROJECT / 'project.config.json']
cloud_files = sorted(file for file in (PROJECT / 'cloudfunctions/dotaReport').iterdir()
                     if file.is_file() and (file.suffix in ['.js', '.json'] or file.name == 'DOTACONSTANTS_LICENSE'))
files += cloud_files
forbidden = [file.relative_to(PROJECT).as_posix() for file in files if file.suffix.lower() in ['.pem', '.key', '.pfx', '.p12'] or file.name.startswith('.env') or file.name in ['preview-qr.png', 'legacy-preview-miniprogram-code.jpg', 'project.private.config.json'] or 'node_modules' in file.parts or 'tests' in file.relative_to(PROJECT).parts]
check('package exclusions', not forbidden, forbidden)
# Detect literal credential assignments without copying their values into results.
literal_secrets = []
for file in files:
    if file.suffix in ['.js', '.json']:
        if re.search(r'(?:api[_-]?key|appsecret|secretaccesskey|private[_-]?key)\s*[=:]\s*[\'\"][A-Za-z0-9_+/=-]{12,}[\'\"]', file.read_text(encoding='utf-8'), re.I):
            literal_secrets.append(file.relative_to(PROJECT).as_posix())
check('literal credential scan', not literal_secrets, {'flaggedFiles': literal_secrets, 'scope': 'Heuristic scan; not a comprehensive secret audit.'})

manifest = [{'path': file.relative_to(PROJECT).as_posix(), 'bytes': file.stat().st_size, 'sha256': hashlib.sha256(file.read_bytes()).hexdigest()} for file in files]
snapshot = ROOT / 'tests/cloud-dotaReport-deployed-20260917-final'
comparison = [{'path': file.name, 'matchesHistoricalSnapshot': (snapshot / file.name).is_file() and hashlib.sha256(file.read_bytes()).digest() == hashlib.sha256((snapshot / file.name).read_bytes()).digest()} for file in cloud_files]
historical_comparison = {'baseline': '2026-09-17 downloaded snapshot; no current cloud inspection',
                         'matchesHistoricalSnapshot': bool(comparison) and all(item['matchesHistoricalSnapshot'] for item in comparison),
                         'files': comparison}

archive = OUT / 'candidate-source.zip'
local_ok = all(item['status'] == 'PASS' for item in results + checks)
archive_info = None
if local_ok:
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as zipped:
        for file in files:
            zipped.write(file, file.relative_to(PROJECT).as_posix())
    with zipfile.ZipFile(archive) as zipped:
        archive_ok = zipped.testzip() is None and sorted(zipped.namelist()) == sorted(item['path'] for item in manifest) and all(hashlib.sha256(zipped.read(item['path'])).hexdigest() == item['sha256'] for item in manifest)
    check('archive integrity', archive_ok, 'Every decompressed file matches the source SHA-256 manifest.')
    archive_info = {'path': archive.name, 'bytes': archive.stat().st_size, 'sha256': hashlib.sha256(archive.read_bytes()).hexdigest(), 'type': 'source archive; NOT a WeChat compiled/uploaded package'}
elif archive.exists():
    archive.unlink()

(OUT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
report = {'checkedAt': datetime.now(timezone(timedelta(hours=8))).isoformat(), 'status': 'PASS' if all(item['status'] == 'PASS' for item in results + checks) else 'FAIL',
          'scope': 'local mock/VM, source/config and archive checks only', 'releaseReady': False,
          'candidateState': 'local candidate; deployment NOT_VERIFIED', 'historicalCloudComparison': historical_comparison,
          'suites': results, 'passedTests': sum(item['passed'] for item in results), 'checks': checks,
          'candidate': archive_info, 'unverified': ['DevTools current compile/visual acceptance', 'backend privacy/domain/env/quota settings', 'current live cloud/API success', 'iOS and Android experience acceptance', 'real WeChat sharing and permissions'],
          'formalOperationsPerformed': []}
(OUT / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False, indent=2))
raise SystemExit(0 if report['status'] == 'PASS' else 1)



