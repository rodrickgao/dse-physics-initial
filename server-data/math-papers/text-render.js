'use strict';

window.mathText = {
  content(value) {
    const fragment = document.createDocumentFragment();
    const pieces = value.split(/(?<!\\)\$/);
    for (const [index, piece] of pieces.entries()) {
      if (index % 2 === 0) {
        fragment.append(document.createTextNode(piece.replaceAll('\\$', '$')));
        continue;
      }
      const math = document.createElement('span');
      math.className = 'math-expression';
      window.katex.render(piece, math, { output: 'htmlAndMathml', throwOnError: false });
      const suffix = pieces[index + 1]?.match(/^[.,;:!?，。；：！？、）]+/)?.[0];
      if (suffix) {
        math.classList.add('with-punctuation');
        math.append(document.createTextNode(suffix));
        pieces[index + 1] = pieces[index + 1].slice(suffix.length);
      }
      fragment.append(math);
    }
    return fragment;
  },

  block(value) {
    if (typeof value === 'string') {
      const paragraph = document.createElement('p');
      paragraph.append(this.content(value));
      return paragraph;
    }
    if (value.figure) {
      const image = document.createElement('img');
      image.className = 'text-figure';
      image.src = value.figure;
      image.alt = document.documentElement.lang === 'en-HK' ? 'Original diagram' : '原卷附圖';
      return image;
    }
    if (value.method) {
      const method = document.createElement('p');
      method.className = 'solution-method-label';
      method.textContent = value.method;
      return method;
    }
    const container = document.createElement('div');
    container.className = 'text-table';
    const table = document.createElement('table');
    value.table.forEach((row, i) => {
      const tr = table.insertRow();
      for (const cell of row) {
        const element = document.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) element.scope = 'col';
        element.append(this.content(cell));
        tr.append(element);
      }
    });
    container.append(table);
    return container;
  },

  question(record) {
    const body = document.createElement('div');
    body.className = 'text-question';
    for (const line of record.lines) {
      body.append(this.block(line));
    }
    if (record.options) {
      const list = document.createElement('ol');
      list.className = 'text-options';
      list.type = 'A';
      for (const choice of record.options) {
        const item = document.createElement('li');
        item.append(typeof choice === 'string' ? this.content(choice) : this.block(choice));
        list.append(item);
      }
      body.append(list);
    }
    return body;
  },

  diagram(file) {
    const figure = document.createElement('figure');
    figure.className = 'solution-diagram';
    const image = document.createElement('img');
    image.src = file;
    image.alt = document.documentElement.lang === 'en-HK' ? 'Solution diagram' : '解答示意圖';
    figure.append(image);
    return figure;
  },

  solution(solution, title) {
    const list = document.createElement('div');
    list.className = 'worked-solution';
    for (const part of solution.parts) {
      const card = document.createElement('section');
      card.className = 'solution-card';
      const heading = document.createElement('h3');
      heading.className = 'solution-part-label';
      heading.textContent = part.label ? title + ' ' + part.label : title;
      card.append(heading);
      let steps = card;
      if (part.diagram) {
        card.classList.add('solution-with-diagram');
        steps = document.createElement('div');
        steps.className = 'solution-steps';
        card.append(this.diagram(part.diagram.file), steps);
      }
      for (const [text, mark, note] of part.rows) {
        const content = this.block(text);
        if (!mark) {
          steps.append(content);
          continue;
        }
        const row = document.createElement('div');
        row.className = 'solution-marked-row';
        const score = document.createElement('span');
        score.className = 'solution-mark';
        score.textContent = mark;
        row.append(content, score);
        if (note) {
          const explanation = this.block(note);
          explanation.className = 'solution-mark-note';
          row.append(explanation);
        }
        steps.append(row);
      }
      list.append(card);
    }
    return list;
  }
};
