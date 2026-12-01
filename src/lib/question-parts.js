const partToken = String.raw`[（(]\s*([a-zA-Z]|[ivxIVX]{2,5}|[1-9]\d?)\s*[)）]`;
const leadingPart = new RegExp(String.raw`^\s*(?:\*?\s*${partToken}\s*){1,3}`);
const partLabels = new RegExp(partToken, 'g');
const afterScore = new RegExp(String.raw`[（(]\s*\d+\s*(?:marks?|分)\s*[)）]\s*(?=\*?\s*${partToken})`, 'gi');
const firstChildAfterIntro = /[.:。：]\s*(?=[（(]\s*(?:i|I|1)\s*[)）]\s*\p{L})/gu;

function readPart(text) {
  const prefix = leadingPart.exec(text);
  if (!prefix) return null;
  const labels = [...prefix[0].matchAll(partLabels)].map(match => match[1]);
  // A parenthesized factor or equation reference can also start a line.
  if (/^(?:[/+×÷=≈−–]|的|和\s*[（(]|and\b)/i.test(text.slice(prefix[0].length))) return null;
  return { labels, length: prefix[0].length, starred: prefix[0].includes('*') };
}

function textPosition(document, element, offset) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (offset < node.length) return [node, offset];
    offset -= node.length;
  }
  return [element, element.childNodes.length];
}

function splitParagraph(document, paragraph, boundaries) {
  if (!boundaries.length) return;
  const fragment = document.createDocumentFragment();
  for (let index = 0; index <= boundaries.length; index++) {
    const range = document.createRange();
    range.setStart(...(boundaries[index - 1]?.after || [paragraph, 0]));
    range.setEnd(...(boundaries[index]?.before || [paragraph, paragraph.childNodes.length]));
    const line = paragraph.cloneNode(false);
    if (index) line.removeAttribute('id');
    line.append(range.cloneContents());
    fragment.append(line);
  }
  paragraph.replaceWith(fragment);
}

function splitQuestionParts(document, root) {
  for (const paragraph of root.querySelectorAll('p')) {
    if (paragraph.parentNode !== root) continue;
    const boundaries = [];
    for (const br of paragraph.querySelectorAll('br')) {
      const after = document.createRange();
      after.setStartAfter(br);
      after.setEnd(paragraph, paragraph.childNodes.length);
      if (readPart(after.toString())) {
        boundaries.push({ before: [br.parentNode, after.startOffset - 1], after: [br.parentNode, after.startOffset] });
      }
    }
    splitParagraph(document, paragraph, boundaries);
  }

  for (const paragraph of [...root.children].filter(block => block.matches('p:not(.study-figure)'))) {
    const text = paragraph.textContent;
    if (!readPart(text) || paragraph.querySelector('br')) continue;
    const positions = [...text.matchAll(afterScore)].map(match => match.index + match[0].length);
    if (!positions.length) continue;
    // Keep an introduction above the numbered parts it introduces.
    const intro = [...text.slice(0, positions[0]).matchAll(firstChildAfterIntro)].at(-1);
    if (intro) positions.unshift(intro.index + intro[0].length);
    splitParagraph(document, paragraph, positions.map(offset => {
      const position = textPosition(document, paragraph, offset);
      return { before: position, after: position };
    }));
  }
}

function partPath(labels, previous) {
  if (labels.length !== 1 || !previous.length) return labels;
  const [label] = labels;
  const [outer, subpart] = previous;
  if (!/^[a-z]$/.test(outer)) return labels;
  if (/^(?:[IVX]+|\d+)$/.test(label)) {
    return /^[ivx]+$/.test(subpart || '') ? [outer, subpart, label] : [outer, label];
  }
  if (/^[ivx]+$/.test(label) && label.charCodeAt(0) !== outer.charCodeAt(0) + 1) return [outer, label];
  return labels;
}

const formatLabels = labels => labels.map(label => `(${label})`).join('');

export function formatQuestionParts(html) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const doc = template.ownerDocument;
  splitQuestionParts(doc, root);

  let previous = [];
  for (const paragraph of [...root.children].filter(block => block.matches('p:not(.study-figure)'))) {
    const part = readPart(paragraph.textContent);
    if (!part) continue;
    const range = doc.createRange();
    range.setStart(paragraph, 0);
    range.setEnd(...textPosition(doc, paragraph, part.length));
    if (range.cloneContents().querySelector('br, img, math, svg')) continue;
    const path = partPath(part.labels, previous);
    const fullLabel = formatLabels(path);
    let shared = 0;
    while (shared < path.length - 1 && path[shared] === previous[shared]) shared++;
    previous = path;

    range.deleteContents();
    paragraph.classList.add('question-part');
    paragraph.dataset.partDepth = shared;
    paragraph.dataset.questionPart = fullLabel;
    const label = doc.createElement('span');
    label.className = 'question-part-label';
    const star = part.starred ? '*' : '';
    label.textContent = star + formatLabels(path.slice(shared));
    const body = doc.createElement('span');
    body.className = 'question-part-text';
    body.append(...paragraph.childNodes);
    if (shared) {
      label.setAttribute('aria-hidden', 'true');
      const accessibleLabel = doc.createElement('span');
      accessibleLabel.className = 'sr-only';
      accessibleLabel.textContent = star + fullLabel + ' ';
      body.prepend(accessibleLabel);
    }
    paragraph.append(label, body);
  }
  return template.innerHTML;
}
