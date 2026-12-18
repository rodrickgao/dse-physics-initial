import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {questions} from '../server/catalog.mjs';

const read = file => JSON.parse(readFileSync(file, 'utf8'));
const get = (lang, id) => read('assets/textbook-exercises/'+lang+'/'+id.split('-')[1]+'.json')[id];

test('reviewed figures are actually served with their labels and current hash', () => {
  for (const item of read('scripts/exercise-figure-review.json')) {
    const row = get(item.language,item.id);
    assert.equal(row[item.field],item.replacement,item.id);
    assert.ok(item.replacement.includes(item.image));
    assert.equal(createHash('sha256').update(readFileSync(item.image)).digest('hex'),item.imageSha256);
    assert.doesNotMatch(item.replacement,/file:\/\//);
  }
  for(const [id,expected] of [['tb-205-10','A P B Q C R D S'],['tb-205-12','A W B X C Y D Z']]){
    const text=get('eng',id).question.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
    assert.ok(text.endsWith(expected),text);
  }
});

test('both language editions use equivalent data and a unique choice for reviewed questions',()=>{
  for (const lang of ['eng','chn']) {
    for(const [key,letter] of Object.entries({'207-16':'A','3A03-9':'B','502-4':'A','E203-4':'A','E401-6':'D','E304-2':'D'})) {
      const row=get(lang,'tb-'+key);
      assert.equal(row.answer,'<p>'+letter+'</p>');
      assert.ok(row.reasoning.length>40);
    }
    const question=id=>get(lang,'tb-'+id).question.replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
    assert.match(question('207-16'),/100 g min/);
    assert.match(question('502-4'),/charcoal|木炭/i);
    assert.match(question('E203-4'),/400 nm.*700 nm/);
    assert.match(question('E401-6'),/magnitude|量值/);
    assert.match(question('E304-2'),/fossil fuels|化石燃料/);
  }
});

test('corrected primary topics and selected multi-part questions survive re-indexing',()=>{
  const changes = read('scripts/question-associations-20261219.json');
  for(const [id,entry] of Object.entries(changes)){
    const row = questions.get(id);
    assert.deepEqual([...row.points].sort(),[...entry.knowledge].sort(),id);
    assert.ok(entry.evidence.length>15,id);
  }
});

test('unmapped questions have bilingual concept notes without inflating card statistics',()=>{
  const notes=read('server/question-concepts.json');
  const unmatched=[...questions].filter(([,q])=>!q.points?.length&&!q.relatedPoints?.length).map(([id])=>id);
  assert.deepEqual(Object.keys(notes).sort(),unmatched.sort());
  for(const entry of Object.values(notes)){
    for(const lang of ['eng','chn']){
      const [title,text]=entry[lang];
      assert.ok(title.length>2 && text.length>26);
    }
  }
});
