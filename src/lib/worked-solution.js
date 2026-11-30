const partPrefix = /^\s*((?:[（(]\s*(?:[a-z]|[ivx]{2,5}|[1-9])\s*[)）]\s*){1,3})/i;
const stepPrefix = /^\s*(?:Step\s+\d{1,2}|第\s*[一二三四五六七八九十\d]+\s*步)\s*[:：.)、]?\s*/i;
const equationStart = /^(?:[=≈≃∝≤≥]|[^\p{Script=Han}.;:]{1,34}\s*[=≈≃∝≤≥]|[\p{Script=Han} ]{1,16}\s*=)/u;
const score = '(?:[1-9]\\d*(?:\\.\\d+)?|0\\.\\d+)[AM]';
const markingSuffix = new RegExp(`(?:^|\\s)((?:\\d+\\s*[×x]\\s*)?${score}(?:\\s*\\+\\s*${score})*)\\s*$`);
const methodPrefix = /^(?:Method\s+[1-9]\d*\b|(?:方法|解法)\s*(?:[一二三四五六七八九十]+|[1-9]\d*))/i;
const partReference = /^(?:[和與与及]\s*[（(]|的(?!確|确)|will\b|would\b)/i;

function textPosition(document, element, offset, end = false) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (offset < node.length || (end && offset === node.length)) return [node, offset];
    offset -= node.length;
  }
  return [element, element.childNodes.length];
}

function partAtStart(text, numbered) {
  const prefix = text.match(partPrefix);
  if (!prefix || partReference.test(text.slice(prefix[0].length))) return null;
  const labels = [...prefix[1].matchAll(/[（(]\s*(\w+)\s*[)）]/g)].map(match => match[1]);
  // Numeric equation references and substituted factors are part of the working.
  if (/^\d+$/.test(labels[0]) &&
      (!numbered || labels.length !== 1 || /^(?:[+×÷−–=\d²³.(（,，]|and\b|及|和)/i.test(text.slice(prefix[0].length)))) return null;
  return { labels, length: prefix[0].trimEnd().length };
}

function hasContent(element) {
  return Boolean(element.textContent.trim() || element.querySelector('img, svg, math, table, hr'));
}

function rangeBeforeEnd(document, paragraph, startOffset) {
  const range = document.createRange();
  range.setStart(...textPosition(document, paragraph, startOffset));
  range.setEnd(paragraph, paragraph.childNodes.length);
  return range;
}

function splitParagraphs(document, root, marking) {
  for (const original of [...root.children].filter(node => node.matches('p'))) {
    let paragraph = original;
    for (const lineBreak of [...original.querySelectorAll('br')]) {
      const after = document.createRange();
      after.setStartAfter(lineBreak);
      after.setEnd(paragraph, paragraph.childNodes.length);
      const before = document.createRange();
      before.setStart(paragraph, 0);
      before.setEndBefore(lineBreak);
      const nextText = after.toString();
      const startsPart = partAtStart(nextText, marking) || stepPrefix.test(nextText);
      const startsScoredLine = marking && nextText.trim() && (markingSuffix.test(before.toString()) ||
        markingSuffix.exec(nextText)?.[1] === nextText.trim());
      if (!startsPart && !startsScoredLine) continue;
      const next = paragraph.cloneNode(false);
      next.removeAttribute('id');
      next.append(after.extractContents());
      lineBreak.remove();
      paragraph.after(next);
      paragraph = next;
    }
  }
}

function extractMark(document, paragraph) {
  const text = paragraph.textContent;
  const mark = text.match(markingSuffix);
  if (!mark) return '';
  const start = text.lastIndexOf(mark[1]);
  const range = rangeBeforeEnd(document, paragraph, start);
  if (range.startContainer.parentElement?.closest('math, sup, sub')) return '';
  range.deleteContents();
  for (const lineBreak of [...paragraph.querySelectorAll('br')].reverse()) {
    const after = document.createRange();
    after.setStartAfter(lineBreak);
    after.setEnd(paragraph, paragraph.childNodes.length);
    if (hasContent(after.cloneContents())) break;
    lineBreak.remove();
  }
  return mark[1].replace(/\s*[×x]\s*/g, ' × ').replace(/\s*\+\s*/g, ' + ');
}

function classifyEquation(paragraph) {
  if (paragraph.matches('.study-figure') || paragraph.querySelector('img, svg, br')) return;
  const math = paragraph.querySelector('math');
  const prose = [...paragraph.childNodes].filter(node => node.localName !== 'math').map(node => node.textContent).join('').trim();
  if (equationStart.test(paragraph.textContent.trim()) || (math && /^[\s,.;:。；，：=+−×÷≈()（）]*$/.test(prose))) {
    paragraph.classList.add('solution-equation');
  }
}

function partPath(labels, previous) {
  const [first] = labels;
  const outer = previous[0];
  const nested = outer && /^[a-z]$/i.test(outer) && labels.length === 1 &&
    (/^[ivx]+$/i.test(first) || /^\d+$/.test(first)) &&
    !(first.length === 1 && first.toLowerCase().charCodeAt(0) === outer.toLowerCase().charCodeAt(0) + 1);
  if (!nested) return labels;
  if (/^\d+$/.test(first) && previous.length > 1 && /^[ivx]+$/i.test(previous[1])) {
    return [outer, previous[1], first];
  }
  return [outer, first];
}

function addCard(document, root, labels) {
  const card = document.createElement('div');
  card.className = 'solution-card';
  if (labels.length) {
    const heading = document.createElement('h4');
    heading.className = 'solution-part-label';
    heading.textContent = labels.map(label => '(' + label + ')').join(' ');
    card.append(heading);
  }
  root.append(card);
  return card;
}

function markRow(document, paragraph, mark) {
  const row = document.createElement('div');
  row.className = 'solution-marked-row';
  const score = document.createElement('span');
  score.className = 'solution-mark';
  score.textContent = mark;
  paragraph.before(row);
  row.append(paragraph, score);
}

export function formatWorkedSolution(html, { marking = false } = {}) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const doc = template.ownerDocument;
  splitParagraphs(doc, root, marking);

  let card;
  let labels = [];
  for (const block of [...root.childNodes]) {
    if (block.nodeType === Node.TEXT_NODE && !block.textContent.trim()) {
      block.remove();
      continue;
    }
    const paragraph = block.matches?.('p') ? block : null;
    if (paragraph && methodPrefix.test(paragraph.textContent.trim())) {
      paragraph.classList.add('solution-method-label');
      root.append(paragraph);
      card = undefined;
      labels = [];
      continue;
    }
    const prefix = paragraph && partAtStart(paragraph.textContent, marking);
    if (prefix) {
      const next = partPath(prefix.labels, labels);
      if (next.join(' ') !== labels.join(' ')) {
        if (card?.childNodes.length === 1 && card.firstElementChild?.matches('.solution-part-label')) card.remove();
        card = addCard(doc, root, next);
      }
      labels = next;
      const range = doc.createRange();
      range.setStart(paragraph, 0);
      range.setEnd(...textPosition(doc, paragraph, prefix.length, true));
      range.deleteContents();
    }
    card ??= addCard(doc, root, []);
    if (!paragraph) {
      card.append(block);
      continue;
    }
    const mark = marking ? extractMark(doc, paragraph) : '';
    if (mark && !hasContent(paragraph)) {
      const previous = card.lastElementChild;
      if (previous?.matches('p, .study-table-wrap')) {
        markRow(doc, previous, mark);
        paragraph.remove();
        continue;
      }
    } else if (!hasContent(paragraph)) {
      paragraph.remove();
      continue;
    }
    classifyEquation(paragraph);
    card.append(paragraph);
    if (mark) markRow(doc, paragraph, mark);
  }
  return template.innerHTML;
}
