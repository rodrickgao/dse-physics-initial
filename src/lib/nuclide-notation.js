export function formatNuclideNotation(html, doc = document) {
  const textNode = doc.defaultView.Node.TEXT_NODE;
  const mathNamespace = 'http://www.w3.org/1998/Math/MathML';
  const beginsNuclide = /(?:^|[\s([（=+→⇒↔,:：，、])$/u;
  const symbolPattern = /^(?:[A-Z][a-z]?|[enpαβγ])(?![A-Za-z])/u;
  if (!/<(?:sub|sup)>[−+\-\d]+<\/(?:sub|sup)>\s*<(?:sup|sub)>/.test(html)) return html;

  const template = doc.createElement('template');
  template.innerHTML = html;
  const paragraphs = new Set();
  for (const first of template.content.querySelectorAll('sub, sup')) {
    if (!first.parentNode) continue;
    const previous = first.previousSibling;
    const second = first.nextSibling;
    const base = second?.nextSibling;
    if (previous && previous.nodeName !== 'BR' &&
      (previous.nodeType !== textNode || !beginsNuclide.test(previous.textContent))) continue;
    if (!second?.matches?.(first.localName === 'sub' ? 'sup' : 'sub') || !base) continue;
    const [atomic, mass] = (first.localName === 'sub' ? [first, second] : [second, first])
      .map(node => node.textContent.trim());
    if (!/^[−+\-]?\d{1,3}$/u.test(atomic) || !/^\d{1,3}$/.test(mass)) continue;

    const isText = base.nodeType === textNode;
    const rawSymbol = base.textContent.trimStart();
    if (!isText && (base.localName !== 'math' || base.querySelector('*:not(mrow, mi, mtext)'))) continue;
    const symbol = rawSymbol.match(symbolPattern)?.[0];
    if (!symbol || (!isText && symbol !== rawSymbol.trimEnd())) continue;

    const math = doc.createElementNS(mathNamespace, 'math');
    math.setAttribute('class', 'study-nuclide');
    const scripts = doc.createElementNS(mathNamespace, 'mmultiscripts');
    const elementSymbol = doc.createElementNS(mathNamespace, 'mi');
    elementSymbol.setAttribute('mathvariant', 'normal');
    elementSymbol.textContent = symbol;
    const atomicNumber = doc.createElementNS(mathNamespace, 'mn');
    atomicNumber.textContent = atomic;
    const massNumber = doc.createElementNS(mathNamespace, 'mn');
    massNumber.textContent = mass;
    scripts.append(elementSymbol, doc.createElementNS(mathNamespace, 'mprescripts'), atomicNumber, massNumber);
    math.append(scripts);

    if (first.parentElement.matches('p')) paragraphs.add(first.parentElement);
    first.replaceWith(math);
    second.remove();
    if (isText) base.textContent = rawSymbol.slice(symbol.length);
    else base.remove();
  }

  if (!template.content.querySelector('.study-nuclide')) return html;
  for (const paragraph of paragraphs) {
    const nuclides = paragraph.querySelectorAll(':scope > .study-nuclide');
    if (nuclides.length > 1 && [...paragraph.childNodes].every(node =>
      node.nodeType === textNode ? !node.textContent.trim() : node.matches?.('.study-nuclide'))) {
      paragraph.classList.add('study-nuclide-line');
    }
  }
  return template.innerHTML;
}
