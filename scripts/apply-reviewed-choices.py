"""Replay editorial corrections after import without overwriting later edits."""
from pathlib import Path
import hashlib
import json


def apply(root=None):
    root = Path(root) if root else Path(__file__).resolve().parents[1]
    revisions = json.loads((root / 'scripts/reviewed-choice-revisions.json').read_text(encoding='utf8'))
    pending = {}
    for entry in revisions:
        key, lang = entry['id'], entry['language']
        chapter = key.split('-')[1]
        path = root / f'assets/textbook-exercises/{lang}/{chapter}.json'
        if path not in pending:
            pending[path] = json.loads(path.read_text(encoding='utf8'))
        question = pending[path][key]
        for field, change in entry['changes'].items():
            value = question[field]
            if value != change['value'] and hashlib.sha256(value.encode()).hexdigest() != change['before']:
                raise ValueError(f'Source changed for {lang} {key} {field}. Review before applying.')
            question[field] = change['value']
    for path, rows in pending.items():
        text = json.dumps(rows, ensure_ascii=False, separators=(',', ':'))
        if text != path.read_text(encoding='utf8'):
            path.write_text(text, encoding='utf8')


if __name__ == '__main__':
    apply()
