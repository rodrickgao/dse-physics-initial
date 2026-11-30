import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets/textbook-exercises'
MATH = re.compile(r'<math\b[^>]*>.*?</math>', re.S)


def digest(value):
    return hashlib.sha256(value.encode('utf-8')).hexdigest()


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def apply():
    reviews = read(ROOT / 'scripts/exercise-formula-repairs.json')
    chapters = {}
    changed = set()
    for review in reviews:
        question_id = review['id']
        chapter = question_id.split('-')[1]
        path = ASSETS / review['language'] / f'{chapter}.json'
        if path not in chapters:
            chapters[path] = read(path)
        record = chapters[path][question_id]
        field = review['field']
        original = record[field]
        if record['source']['sha256'] != review['source_sha256']:
            raise ValueError(f'{path.name} {question_id} {field}: source changed since formula review')
        checksum = digest(original)
        if checksum == review['after_sha256']:
            continue
        if checksum != review['before_sha256']:
            raise ValueError(f'{path.name} {question_id} {field}: content changed since formula review')
        answer = original
        if 'math' in review:
            replacements = {index: math for index, math in review['math']}
            matches = iter(MATH.finditer(answer))
            for index, match in reversed(list(enumerate(matches))):
                if index in replacements:
                    answer = answer[:match.start()] + replacements[index] + answer[match.end():]
        for old, new in review.get('replacements', []):
            if answer.count(old) != 1:
                raise ValueError(f'{question_id} {field}: expected one occurrence of reviewed content')
            answer = answer.replace(old, new, 1)
        if digest(answer) != review['after_sha256']:
            raise ValueError(f'{question_id} {field}: formula repair does not match the reviewed result')
        record[field] = answer
        changed.add(path)
    for path in sorted(changed):
        path.write_text(json.dumps(chapters[path], ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    print(f'{len(reviews)} formula reviews verified. {len(changed)} chapter files updated.')


if __name__ == '__main__':
    apply()
