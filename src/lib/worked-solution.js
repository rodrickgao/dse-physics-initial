const partPrefix = /^\s*(?:[（(]\s*(?:[a-z]|[ivx]{2,}|\d{1,2})\s*[)）]\s*){1,3}/i;
const stepPrefix = /^\s*(?:Step\s+\d{1,2}|第\s*[一二三四五六七八九十\d]+\s*步)\s*[:：.)、]?\s*/i;
const finalAnswer = /(?:^|\s)((?:Final answer|Answer|最终答案|最終答案|答案)\s*[:：]\s*[A-D][.。]?)\s*$/i;
const answerPrefix = /^\s*(?:Final answer|Answer|最终答案|最終答案|答案)\s*[:：]\s*\S/i;
const equationStart = /^(?:[\p{L}](?:[\p{L}\d_′'⊥.,]{0,6})|[A-Z][a-z]{2,20}(?: [a-z]{2,20}){0,3}|[−+]?\d[\d.]*\s*(?:[×÷*/]|\s))[^\p{Script=Han}.;:]{0,20}?\s*(?:=|≈|≃|∝|≤|≥)/u;

function textPosition(element, offset) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (offset <= node.length) return [node, offset];
    offset -= node.length;
  }
  return [element, element.childNodes.length];
}

export function formatWorkedSolution(html) {
  const template = document.createElement('template');
  template.innerHTML = html;

  // A new, explicitly labelled subpart starts a row. Other source line breaks stay as written.
  for (const original of [...template.content.children].filter(node => node.matches('p'))) {
    let paragraph = original;
    for (const lineBreak of [...original.children].filter(node => node.matches('br'))) {
      const remainder = document.createRange();
      remainder.setStartAfter(lineBreak);
      remainder.setEnd(paragraph, paragraph.childNodes.length);
      if (!partPrefix.test(remainder.toString()) && !stepPrefix.test(remainder.toString())) continue;
      const next = paragraph.cloneNode(false);
      next.removeAttribute('id');
      next.append(remainder.extractContents());
      lineBreak.remove();
      paragraph.after(next);
      paragraph = next;
    }
  }

  for (const paragraph of [...template.content.children].filter(node => node.matches('p'))) {
    const text = paragraph.textContent;
    const prefix = text.match(partPrefix) || text.match(stepPrefix);
    if (prefix) {
      const range = document.createRange();
      range.setStart(paragraph, 0);
      range.setEnd(...textPosition(paragraph, prefix[0].trimEnd().length));
      const label = document.createElement('span');
      label.className = 'solution-part-label';
      label.append(range.extractContents());
      range.insertNode(label);
      paragraph.classList.add('solution-part');
    }

    const body = text.slice(prefix?.[0].length || 0).trim();
    const result = body.match(finalAnswer);
    if (result && result.index > 0) {
      const range = document.createRange();
      range.setStart(...textPosition(paragraph, text.lastIndexOf(result[1])));
      range.setEnd(paragraph, paragraph.childNodes.length);
      const answer = document.createElement('p');
      answer.className = 'solution-result';
      answer.append(range.extractContents());
      paragraph.after(answer);
    } else if (answerPrefix.test(body)) {
      paragraph.classList.add('solution-result');
      continue;
    }

    if (paragraph.matches('.study-figure') || paragraph.querySelector('img, svg, br')) continue;
    const equationText = [...paragraph.childNodes]
      .filter(node => node.nodeType !== Node.ELEMENT_NODE || !node.matches('.solution-part-label, math'))
      .map(node => node.textContent).join('').trim();
    const mathOnly = paragraph.querySelector('math') && /^[\s,.;:。；，：=+−×÷≈()（）]*$/.test(equationText);
    if (mathOnly || equationStart.test(body)) paragraph.classList.add('solution-equation');
  }
  return template.innerHTML;
}
