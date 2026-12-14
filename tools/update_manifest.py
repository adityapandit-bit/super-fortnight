#!/usr/bin/env python3
"""Regenerate the atomic Android web-update manifest before publishing web changes."""
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
names = ['index.html', 'app.js', 'styles.css', 'assets/logo.png']
files = {name: hashlib.sha256((root / name).read_bytes()).hexdigest() for name in names}
version = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()[:16]
(root / 'web-manifest.json').write_text(json.dumps({'version': version, 'files': files}, indent=2) + '\n')
print('Web update version:', version)
