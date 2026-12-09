import {calculate} from './finance.mjs';
import {listRecords, storeRecord, removeRecord} from './storage.mjs';
const $ = selector => document.querySelector(selector);
const form = $('#fields');
const fields = form.elements;
const symbols = {AMD:'֏', USD:'$', EUR:'€'};
const modeNames = {with:'Ипотека со взносом', without:'Ипотека без взноса', deposit:'Депозит'};
const drafts = {};
let mode = 'with', active = null, result;
function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function read() {
  return {mode, ...Object.fromEntries(new FormData(form)), reinvest:fields.reinvest.checked, topup:fields.topup.checked};
}
function apply(data) {
  mode = data.mode;
  for (const field of fields) {
    if (!(field.name in data)) continue;
    if (field.type === 'checkbox') field.checked = data[field.name];
    else field.value = data[field.name];
  }
  render();
}
function money(value) {
  const cents = value % 100n;
  return (value / 100n).toLocaleString('ru-RU') + (cents ? ',' + String(cents).padStart(2,'0') : '') + ' ' + symbols[fields.currency.value];
}
let page = 0;
const pageSize = 60;
function render() {
  page = 0;
  const deposit = mode === 'deposit';
  $('#options').hidden = !deposit;
  $('#additionBox').hidden = !fields.topup.checked;
  $('#downBox').hidden = mode !== 'with';
  $('#amountLabel').textContent = deposit ? 'Начальная сумма вклада' : 'Стоимость жилья';
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  $('#output').replaceChildren();
  $('#error').textContent = '';
  $('#status').textContent = '';
  try {
    result = calculate(read());
    const labels = deposit ? ['Собственные средства','Заработано процентов','Выплачено отдельно'] : ['Сумма кредита','Переплата по процентам','Всего выплат банку'];
    $('#output').append(element('p',deposit ? 'На вкладе в конце срока' : 'Ежемесячный платёж'),element('strong',money(result.main)));
    labels.forEach((label,i) => {
      const row = element('div','');
      row.className = 'metric';
      row.append(element('span',label),element('b',money(result.details[i])));
      $('#output').append(row);
    });
  } catch (error) {
    result = null;
    $('#error').textContent = error.message;
  }
  $('#schedule').hidden = !result;
  $('#save').disabled = !result;
  drawTable();
}
function drawTable() {
  if (!result || !$('#schedule').open) return;
  const labels = mode === 'deposit' ? ['Месяц','Пополнение','Проценты','Выплачено','Остаток'] : ['Месяц','Платёж','Основной долг','Проценты','Остаток'];
  const heading = document.createElement('tr');
  heading.append(...labels.map(text => element('th',text)));
  $('thead').replaceChildren(heading);
  const first = page * pageSize;
  const end = Math.min(first + pageSize, result.rows.length);
  $('#pages').hidden = result.rows.length <= pageSize;
  $('#prev').disabled = page === 0;
  $('#next').disabled = end === result.rows.length;
  $('#range').textContent = (first + 1) + '–' + end + ' из ' + result.rows.length;
  $('.scroll').scrollTop = 0;
  $('tbody').replaceChildren(...result.rows.slice(first,end).map(values => {
    const row = document.createElement('tr');
    row.append(...values.map((x,i) => element('td',i ? money(x) : x)));
    return row;
  }));
}
function view(saved) {
  $('#saved').hidden = !saved;
  $('#calculator').hidden = saved;
  $('#status').textContent = '';
}
function library() {
  view(true);
  const cards = $('#records');
  cards.replaceChildren();
  try {
    const records = listRecords();
    if (!records.length) cards.append(element('p','Здесь появятся сохранённые расчёты.'));
    for (const record of records) {
      const card = element('article','');
      const open = element('button',record.title);
      open.onclick = () => { active = record; view(false); apply(record.data); };
      const del = element('button','Удалить');
      del.onclick = () => {
        if (!confirm('Удалить «' + record.title + '»?')) return;
        try { removeRecord(record.id); if (active?.id === record.id) active = null; library(); }
        catch { $('#status').textContent = 'Не удалось удалить расчёт.'; }
      };
      card.append(open,element('span',modeNames[record.data.mode] + ' · ' + record.data.currency),del);
      cards.append(card);
    }
  } catch { $('#status').textContent = 'Хранилище расчётов недоступно.'; }
}
document.querySelectorAll('[data-mode]').forEach(button => button.onclick = () => {
  const next = button.dataset.mode;
  if (next === mode) return;
  drafts[mode] = {data:read(), active};
  active = drafts[next]?.active ?? null;
  apply(drafts[next]?.data ?? {...read(), mode:next, months:next === 'deposit' ? '12' : '240'});
});
form.oninput = render;
form.onsubmit = e => e.preventDefault();
$('#prev').onclick = () => { page--; drawTable(); };
$('#next').onclick = () => { page++; drawTable(); };
$('#schedule').ontoggle = drawTable;
$('#library').onclick = library;
$('#back').onclick = () => view(false);
$('#save').onclick = () => {
  $('#title').value = active?.title ?? modeNames[mode];
  $('#confirm').textContent = active ? 'Обновить' : 'Сохранить';
  $('#copy').hidden = !active;
  $('#dialog').returnValue = '';
  $('#dialog').showModal();
  $('#title').select();
};
$('#dialog').onclose = () => {
  const choice = $('#dialog').returnValue;
  if (!['save','copy'].includes(choice)) return;
  const record = {id:choice === 'save' && active ? active.id : crypto.randomUUID(), title:$('#title').value.trim() || modeNames[mode], data:read(), time:Date.now()};
  try { storeRecord(record); active = record; $('#status').textContent = 'Сохранено: ' + record.title; }
  catch { $('#status').textContent = 'Не удалось сохранить расчёт на устройстве.'; }
};
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {
  $('#status').textContent = 'Офлайн-режим пока недоступен.';
});
