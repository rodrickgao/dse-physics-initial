const partPrefix = /^\s*((?:[（(]\s*(?:[a-z]|[ivx]{2,5}|[1-9])\s*[)）]\s*){1,3})/i;
const stepPrefix = /^\s*(?:Step\s+\d{1,2}|第\s*[一二三四五六七八九十\d]+\s*步)\s*[:：.)、]?\s*/i;
const equationStart = /^(?:[=≈≃∝≤≥]|[^\p{Script=Han}.;:]{1,34}\s*[=≈≃∝≤≥]|[\p{Script=Han} ]{1,16}\s*=)/u;
const score = '(?:[1-9]\\d*(?:\\.\\d+)?|0\\.\\d+)[AM]';
const markingSuffix = new RegExp(`(?:^|[\\s:：)）])((?:\\d+\\s*[×x]\\s*)?${score}(?:\\s*\\+\\s*${score})*)\\s*$`);
const officialScore = `(?:${score}|0[AM])(?![a-z])`;
const sourceScore = new RegExp(`^(?:\\d+\\s*[×x]\\s*)?${officialScore}(?:\\s*[/+]\\s*${officialScore})*`);
const totalScore = /^\d+\s*(?:marks?\b|分)/;
const criterionScore = new RegExp(`^(.+?)(?:\\s+|(?<=[）)]))(${officialScore})$`);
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
      (!numbered || labels.length !== 1 || /^(?:[+×÷/−–=\d²³.(（,，]|(?:and|gives?|yields?)\b|及|和|相除|可得)/i.test(text.slice(prefix[0].length)))) return null;
  return { labels, length: prefix[0].trimEnd().length };
}

function hasContent(element) {
  return Boolean(element.textContent.trim() || element.querySelector('img, svg, math, table, hr'));
}

function unwrapFigureParts(root) {
  for (const wrapper of [...root.children].filter(block => block.matches('.study-table-wrap'))) {
    const table = wrapper.firstElementChild;
    if (wrapper.children.length !== 1 || !table?.matches('table') || table.rows.length !== 1) continue;
    const [label, figure, extra] = table.rows[0].cells;
    if (!figure || extra || label.children.length !== 1 || figure.children.length !== 1) continue;
    const heading = label.firstElementChild;
    const image = figure.firstElementChild;
    if (!heading.matches('p') || heading.children.length ||
        heading.textContent.trim() !== heading.textContent.match(partPrefix)?.[0].trim() ||
        !image.matches('p') || image.textContent.trim() || !image.querySelector('img')) continue;
    image.classList.add('study-figure');
    wrapper.replaceWith(heading, image);
  }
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
  return displayMark(mark[1]);
}

function displayMark(mark) {
  return mark.replace(/\s*([×x+/])\s*/g, (_, separator) => ` ${separator === 'x' ? '×' : separator} `);
}

function bracketedMark(raw) {
  const text = raw.trim();
  const mark = text.match(sourceScore)?.[0] || text.match(totalScore)?.[0];
  if (mark) {
    const noteStart = raw.length - raw.trimStart().length +
      mark.length + (text.slice(mark.length).match(/^[\s,，、;；:：]+/)?.[0].length || 0);
    return { mark: displayMark(mark), noteStart };
  }
  // Some source notes put the mark after each criterion.
  const criteria = text.split(/[;；]/).map(criterion => criterion.trim().match(criterionScore));
  if (criteria.every(Boolean)) {
    return { mark: criteria.map(match => match[2]).join(' + '), note: criteria.map(match => match[1]).join(' / ') };
  }
  return null;
}

function splitSourceMarks(document, root) {
  const marks = new WeakMap();
  for (const paragraph of [...root.children].filter(block => block.matches('p'))) {
    const text = paragraph.textContent;
    let start = 0;
    const copy = (from, to, throughEnd = false) => {
      const range = document.createRange();
      const first = from ? textPosition(document, paragraph, from, true) : [paragraph, 0];
      const last = throughEnd ? [paragraph, paragraph.childNodes.length] : textPosition(document, paragraph, to);
      range.setStart(...first);
      range.setEnd(...last);
      return range.cloneContents();
    };
    const append = (end, mark, throughEnd = false) => {
      const line = paragraph.cloneNode(false);
      line.removeAttribute('id');
      if (end > start || throughEnd) line.append(copy(start, end, throughEnd));
      if (mark) marks.set(line, mark);
      if (mark || hasContent(line)) paragraph.before(line);
      return line;
    };
    for (const match of text.matchAll(/\[([^\[\]]+)\]/g)) {
      const mark = bracketedMark(match[1]);
      if (!mark) continue;
      const end = match[1].trimEnd().length;
      if (mark.noteStart < end) {
        mark.note = copy(match.index + 1 + mark.noteStart, match.index + 1 + end);
      }
      const line = append(match.index, mark);
      start = match.index + match[0].length;
      const punctuation = text.slice(start).match(/^\s*([：:；;，,。]|\.(?!\d))/);
      if (punctuation) {
        line.append(punctuation[1]);
        start += punctuation[0].length;
      }
    }
    if (start) {
      append(text.length, null, true);
      paragraph.remove();
    }
  }
  return marks;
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
  // Consecutive standalone uppercase Roman labels belong to the same level.
  if (labels.length === 1 && /^[IVX]+$/.test(first) && /^[IVX]+$/.test(outer || '')) return labels;
  const nested = outer && /^[a-z]$/i.test(outer) && labels.length === 1 &&
    (/^[ivx]+$/i.test(first) || /^\d+$/.test(first)) &&
    !(first.length === 1 && first.toLowerCase().charCodeAt(0) === outer.toLowerCase().charCodeAt(0) + 1);
  if (!nested) return labels;
  if ((/^\d+$/.test(first) || /^[IVX]+$/.test(first)) && previous.length > 1 && /^[ivx]+$/.test(previous[1])) {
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

export function formatWorkedSolution(html, { marking = false, sourceMarking = false, appendixLabel = '' } = {}) {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  const doc = template.ownerDocument;
  if (marking && !sourceMarking) unwrapFigureParts(root);
  splitParagraphs(doc, root, marking && !sourceMarking);
  const sourceMarks = sourceMarking && splitSourceMarks(doc, root);
  const figures = [];
  if (sourceMarking) {
    // Transcriptions often collect all diagrams at the end of the question.
    // Keep these together so a diagram cannot appear to belong to the final subpart.
    for (const block of [...root.children].reverse()) {
      if (!block.matches('.study-figure')) break;
      figures.unshift(block);
    }
    if (figures.length === root.children.length) figures.length = 0;
    for (const figure of figures) figure.remove();
  }

  let card;
  let labels = [];
  const partCards = new Map();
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
      partCards.clear();
      continue;
    }
    const prefix = paragraph && partAtStart(paragraph.textContent, marking);
    if (prefix) {
      const next = partPath(prefix.labels, labels);
      if (next.join(' ') !== labels.join(' ')) {
        if (card?.childNodes.length === 1 && card.firstElementChild?.matches('.solution-part-label')) card.remove();
        const key = next.join(' ');
        card = partCards.get(key);
        if (!card || !root.contains(card)) {
          card = addCard(doc, root, next);
          if (sourceMarking) partCards.set(key, card);
        }
      }
      labels = next;
      const range = doc.createRange();
      range.setStart(paragraph, 0);
      const separator = sourceMarking ? paragraph.textContent.slice(prefix.length).match(/^\s*[,，]\s*/)?.[0].length || 0 : 0;
      range.setEnd(...textPosition(doc, paragraph, prefix.length + separator, true));
      range.deleteContents();
    }
    card ??= addCard(doc, root, []);
    if (!paragraph) {
      card.append(block);
      continue;
    }
    const source = sourceMarks && sourceMarks.get(paragraph);
    const mark = sourceMarking ? source?.mark : marking ? extractMark(doc, paragraph) : '';
    const previous = card.lastElementChild;
    let note = source?.note;
    if (mark && !hasContent(paragraph)) {
      if (note) {
        paragraph.classList.add('solution-mark-note');
        paragraph.append(note);
        note = null;
        card.append(paragraph);
        markRow(doc, paragraph, mark);
      } else if (previous?.matches('p, .study-table-wrap')) {
        markRow(doc, previous, mark);
        paragraph.remove();
      } else {
        card.append(paragraph);
        markRow(doc, paragraph, mark);
      }
    } else if (!hasContent(paragraph)) {
      paragraph.remove();
    } else {
      classifyEquation(paragraph);
      card.append(paragraph);
      if (mark) markRow(doc, paragraph, mark);
    }
    if (note) {
      const detail = doc.createElement('p');
      detail.className = 'solution-mark-note';
      detail.append(note);
      card.append(detail);
    }
  }
  if (figures.length) {
    const appendix = addCard(doc, root, []);
    const heading = doc.createElement('h4');
    heading.className = 'solution-part-label';
    heading.textContent = appendixLabel;
    appendix.append(heading, ...figures);
  }
  return template.innerHTML;
}
