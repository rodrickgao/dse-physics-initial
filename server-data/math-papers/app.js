'use strict';

const bank = window.mathPapers;
try {
  const theme=localStorage.getItem('dse-physics-theme-v1');
  document.documentElement.classList.toggle('dark',theme?theme==='dark':matchMedia('(prefers-color-scheme: dark)').matches);
} catch {}

const bankYears = [...new Set(bank.map(paper => paper.year))]
  .sort((a, b) => (Number(b) || 0) - (Number(a) || 0));
const words = {
  zh: {
    brand: 'DSE 数学真题库', home: '返回首页', textbookResources: '课本自学资源',
    year: '年份', paper: '试卷', nav: '试卷及题号', language: '试卷语言',
    showDirectory: '选择试卷及题目', hideDirectory: '收起', pickQuestion: '选择题目',
    paperNames: {P1: '卷一', P2: '卷二'}, sample: '样本试卷', practice: '练习卷',
    A: '甲部', A1: '甲部（1）', A2: '甲部（2）', B: '乙部', all: '题号',
    question: n => `第 ${n} 题`, page: n => `第 ${n} 页`,
    previous: '上一题', next: '下一题',
    showAnswer: '查看解答', hideAnswer: '收起解答', unavailable: '暂无解答',
    officialKey: '官方答案', referenceKey: '参考答案', otherLanguage: '（英文卷）',
    provisionalKey: '练习卷暂定答案'
  },
  en: {
    brand: 'DSE Mathematics', home: 'Back to home', textbookResources: 'Textbook self-study resources',
    year: 'Year', paper: 'Paper', nav: 'Papers and questions', language: 'Paper language',
    showDirectory: 'Choose paper and question', hideDirectory: 'Collapse', pickQuestion: 'Choose question',
    paperNames: {P1: 'Paper 1', P2: 'Paper 2'}, sample: 'Sample paper', practice: 'Practice paper',
    A: 'Section A', A1: 'Section A(1)', A2: 'Section A(2)', B: 'Section B', all: 'Questions',
    question: n => `Question ${n}`, page: n => `Page ${n}`,
    previous: 'Previous', next: 'Next',
    showAnswer: 'Show answer', hideAnswer: 'Hide answer', unavailable: 'Answer unavailable',
    officialKey: 'Official answer', referenceKey: 'Answer key', otherLanguage: ' (Chinese paper)',
    provisionalKey: 'Provisional answer key'
  }
};

const get = id => document.getElementById(id);
const mobileDirectory = window.matchMedia('(max-width: 820px)');
let keepAnswer = false;
const directoryPreference = 'dse-math-directory-collapsed';
let directoryCollapsed = false;
let pickerOpen = false;
try {
  directoryCollapsed = localStorage.getItem(directoryPreference) === 'true';
} catch {
  // The local site still works when browser storage is unavailable.
}
let current;
let jumpToQuestion = false;

function node(tag, name, value) {
  const element = document.createElement(tag);
  if (name) element.className = name;
  if (value !== undefined) element.textContent = value;
  return element;
}

function address(locale, year, paper, item) {
  return '#' + [locale, year, paper, item].filter(Boolean).join('/');
}

function link(text, href, className) {
  const element = node('a', className, text);
  element.href = href;
  return element;
}

function images(items, caption, className) {
  const group = node('div', className);
  items.forEach((item, index) => {
    const element = link(undefined, item.file);
    element.target = '_blank';
    element.rel = 'noopener';
    const img = node('img');
    img.src = item.file;
    img.width = item.width;
    img.height = item.height;
    img.alt = items.length > 1 ? `${caption} (${index + 1}/${items.length})` : caption;
    if (index > 0) img.loading = 'lazy';
    img.decoding = 'async';
    element.append(img);
    group.append(element);
  });
  return group;
}

function selector(element, options, chosen) {
  element.replaceChildren(...options.map(([value, name]) => {
    const option = node('option', '', name);
    option.value = value;
    return option;
  }));
  element.value = chosen;
}

const sheet=get('math-sheet');
get('sheet-close').onclick=()=>sheet.close();
sheet.onclose=()=>{pickerOpen=false;updateDirectory()};
function updateDirectory() {
  const t = words[current.locale];
  const showSheet=mobileDirectory.matches&&pickerOpen;
  get('sheet-title').textContent=t.pickQuestion;
  get('sheet-close').setAttribute('aria-label',current.locale==='en'?'Close':'关闭');
  if(showSheet&&!sheet.open){
    sheet.append(get('paper-nav'));sheet.showModal();
  }else if(!showSheet&&sheet.contains(get('paper-nav'))){
    get('mobile-picker').after(get('paper-nav'));sheet.close();
  }
  get('paper-nav').hidden = mobileDirectory.matches ? !pickerOpen : directoryCollapsed;
  get('workspace').classList.toggle('directory-collapsed', !mobileDirectory.matches && directoryCollapsed);
  get('directory-toggle').setAttribute('aria-expanded', String(!directoryCollapsed));
  get('directory-arrow').setAttribute('d', directoryCollapsed ? 'm14 9 3 3-3 3' : 'm16 15-3-3 3-3');
  get('directory-action').textContent = directoryCollapsed ? t.showDirectory : t.hideDirectory;
  get('mobile-picker').setAttribute('aria-expanded', String(pickerOpen));
}

function render() {
  const [requestedLanguage, requestedYear, requestedPaper, requestedItem] = location.hash.slice(1).split('/');
  const locale = requestedLanguage === 'en' ? 'en' : 'zh';
  const t = words[locale];
  const available = bank.filter(entry => entry.locale === locale);
  const years = [...new Set(available.map(entry => entry.year))];
  const year = bankYears.includes(requestedYear) ? requestedYear : years[0];
  const yearPapers = bank.filter(entry => entry.year === year);
  const paperLocale = yearPapers.some(entry => entry.locale === locale) ? locale : yearPapers[0].locale;
  const papers = yearPapers.filter(entry => entry.locale === paperLocale);
  const paper = papers.find(entry => entry.paper === requestedPaper) || papers[0];
  const items = paper.items;
  const item = items.find(entry => entry.id === requestedItem) || items[0];
  const index = items.indexOf(item);
  const title = item.kind === 'page' ? t.page(item.number) : t.question(item.number);
  current = {locale, year, paper: paper.paper, item: item.id};
  document.documentElement.lang = locale === 'en' ? 'en-HK' : 'zh-Hant-HK';
  document.title = t.brand;
  get('brand').textContent = t.brand;
  get('textbook-resources-label').textContent = t.textbookResources;
  get('year-label').textContent = t.year;
  get('paper-label').textContent = t.paper;
  get('paper-nav').setAttribute('aria-label', t.nav);
  get('picker-label').textContent = t.pickQuestion;
  get('picker-selection').textContent = `${t[year] || year} · ${t.paperNames[paper.paper]} · ${title}`;
  updateDirectory();
  get('language').setAttribute('aria-label', t.language);
  get('reader').setAttribute('aria-label', t.question(item.number));
  get('home').setAttribute('aria-label', t.home);
  get('home').title = t.home;
  get('home').setAttribute('data-subject',locale==='en'?'Home':'首页');
  get('language').querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', button.value === locale));
  selector(get('year'), bankYears.map(entry => [
    entry, (t[entry] || entry) + (years.includes(entry) ? '' : t.otherLanguage)
  ]), year);
  selector(get('paper'), papers.map(entry => [entry.paper, t.paperNames[entry.paper]]), paper.paper);

  const nav = get('question-nav');
  nav.replaceChildren();
  for (const section of new Set(items.map(entry => entry.section))) {
    nav.append(node('h2', 'nav-title', t[section]));
    const numbers = node('div', 'numbers');
    for (const entry of items.filter(candidate => candidate.section === section)) {
      const label = entry.kind === 'page' ? t.page(entry.number) : t.question(entry.number);
      const anchor = link(entry.number, address(locale, year, paper.paper, entry.id));
      anchor.setAttribute('aria-label', label);
      if (entry === item) anchor.setAttribute('aria-current', 'location');
      numbers.append(anchor);
    }
    nav.append(numbers);
  }

  const card = node('article', 'reader-card');
  const header = node('div', 'reader-header');
  const questionTitle = node('h1', '', title);
  questionTitle.tabIndex = -1;
  header.append(node('p','paper-caption',(t[year] || year)+' · '+t.paperNames[paper.paper]),questionTitle);
  const body = node('div', 'reader-body');
  const transcription = window.mathTextBank?.papers[`${paperLocale}-${year}-${paper.paper}`]?.[item.number];
  const choiceKey = paper.paper === 'P2' ? window.mathTextBank?.keys[year]?.[item.number - 1] : undefined;
  const choiceKeySource = choiceKey ? window.mathTextBank.keySources?.[year] : undefined;
  if (transcription?.question) {
    body.append(window.mathText.question(transcription.question));
  } else {
    body.append(images(item.images, title, 'question-images'));
  }
  const historical = paper.paper === 'P1' ? window.mathTextBank?.historicalDiagrams?.[year]?.[item.number] : undefined;
  const cardDiagrams = new Set(transcription?.solution?.parts.map(part => part.diagram?.file));
  const diagrams = historical?.filter(file => !cardDiagrams.has(file));
  const answer = node('div', 'answer-content');
  answer.id = 'question-answer';
  answer.hidden = true;
  if (diagrams?.length) {
    const group = node('div', 'historical-diagrams');
    group.append(...diagrams.map(file => window.mathText.diagram(file)));
    answer.append(group);
  }
  if (choiceKey) {
    const key = node('section', 'solution-card choice-key');
    const keyLabel = year === 'practice' ? t.provisionalKey
      : choiceKeySource && year !== 'sample' ? t.referenceKey : t.officialKey;
    key.append(node('h3', 'solution-part-label', keyLabel), node('p', 'answer-key', choiceKey));
    answer.append(key);
  } else if (transcription?.solution) {
    answer.append(window.mathText.solution(transcription.solution, title));
  }
  const hasAnswer = answer.hasChildNodes();
  const toggle = node('button', 'answer-toggle', hasAnswer ? t.showAnswer : t.unavailable);
  toggle.type = 'button';
  toggle.disabled = !hasAnswer;
  toggle.setAttribute('aria-controls', answer.id);
  toggle.setAttribute('aria-expanded', 'false');
  toggle.addEventListener('click', () => {
    answer.hidden = !answer.hidden;
    toggle.setAttribute('aria-expanded', String(!answer.hidden));
    toggle.textContent = answer.hidden ? t.showAnswer : t.hideAnswer;
  });
  if (keepAnswer && hasAnswer) toggle.click();
  keepAnswer = false;
  body.append(toggle, answer);
  const pager = node('div', 'pager');
  for (const [direction, name] of [[-1, t.previous], [1, t.next]]) {
    const target = items[index + direction];
    pager.append(target ? link(name, address(locale, year, paper.paper, target.id)) : node('span', '', name));
  }
  card.append(header, body, pager);
  get('reader').replaceChildren(card);
  const tip=get('math-tip');
  if(tip)tip.querySelector('span').textContent=locale==='en'?'Choose a year, paper and question in the directory. Switch language without closing your answer.':'在目录中选择年份、试卷和题号。切换语言时，已展开的解答会保留。';
}

mobileDirectory.addEventListener('change', updateDirectory);
get('directory-toggle').addEventListener('click', () => {
  directoryCollapsed = !directoryCollapsed;
  updateDirectory();
  try {
    localStorage.setItem(directoryPreference, String(directoryCollapsed));
  } catch {
    // Keep the new setting in memory when the browser blocks storage.
  }
});
get('mobile-picker').addEventListener('click', () => {
  pickerOpen = !pickerOpen;
  updateDirectory();
});
get('year').addEventListener('change', event => {
  const year = event.target.value;
  const papers = bank.filter(entry => entry.year === year);
  const locale = papers.some(entry => entry.locale === current.locale) ? current.locale : papers[0].locale;
  location.hash = address(locale, year, current.paper);
});
get('paper').addEventListener('change', event => { location.hash = address(current.locale, current.year, event.target.value); });
get('language').addEventListener('click', event => {
  if (!event.target.value || current.locale === event.target.value) return;
  try {localStorage.setItem('dse-physics-language-v1',event.target.value==='en'?'eng':'chn')}catch{}
  keepAnswer = !!document.querySelector('.answer-toggle[aria-expanded=true]');
  location.hash = address(event.target.value, current.year, current.paper, current.item);
});
document.addEventListener('click', event => {
  const target = event.target.closest('.numbers a, .pager a');
  if (!target || !mobileDirectory.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  pickerOpen = false;
  if (target.hash !== location.hash) {
    jumpToQuestion = true;
  } else {
    updateDirectory();
    get('reader').scrollIntoView({block: 'start'});
  }
});
window.addEventListener('hashchange', () => {
  render();
  if (jumpToQuestion && mobileDirectory.matches) {
    get('reader').querySelector('h1').focus({preventScroll: true});
    get('reader').scrollIntoView({block: 'start'});
  }
  jumpToQuestion = false;
});
try {
 if(!localStorage.getItem('studio-math-tip')){
   const tip=node('aside','math-hint');
   tip.id='math-tip';
   const dismiss=node('button','', '×');
   dismiss.setAttribute('aria-label','关闭 / Close');
   dismiss.onclick=()=>tip.remove();
   tip.append(node('span',''),dismiss);
   document.body.append(tip);
   localStorage.setItem('studio-math-tip','1');
   setTimeout(()=>tip.remove(),6500);
 }
}catch{}
render();
