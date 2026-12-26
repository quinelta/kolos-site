// Интерфейс поверх сцены. Все тексты и цифры — из data/stations.json.
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = tie(text); return n; };
const tie = s => String(s).replace(/(\d)–(\d)/g, '$1\u2060–\u2060$2');   // диапазоны не рвём по строкам
const num = v => typeof v === 'number' ? v.toLocaleString('ru-RU') : v;

export function createUI(data, stations, select, camera) {
  const $ = id => document.getElementById(id), byId = Object.fromEntries(data.stations.map(s => [s.id, s])), order = data.stations.map(s => s.id);
  $('plant').textContent = data.plant.name.replace(' у ', ' у\u00a0'); $('product').replaceChildren(el('span', 'sum', data.plant.summary + '. '), el('span', 'short', data.plant.summary_short + '. '), 'Нажмите на этап, чтобы увидеть, как он работает.'); $('status').textContent = data.plant.stage_label; $('team').replaceChildren(el('span', 'sum', data.plant.crew.scene_label), el('span', 'short', data.plant.crew.scene_label_short));
  const pins = {}, cells = {};
  for (const s of data.stations) {
    const b = el('button', 'pin'); b.type = 'button'; b.append(el('b', '', s.order), el('span', '', s.name)); b.onclick = () => select(s.id); $('pins').append(b); pins[s.id] = b;
    const c = el('button', '', s.order); c.type = 'button'; c.title = s.name; c.setAttribute('aria-label', `${s.order}. ${s.name}`); c.onclick = () => select(s.id); const li = el('li'); li.append(c); $('stages').append(li); cells[s.id] = c;
  }
  // Размеры подписей меряем один раз, а не каждый кадр
  const size = new Map(), box = n => { let b = size.get(n); if (!b) size.set(n, b = [n.offsetWidth, n.offsetHeight]); return b; }; let shut = null; const fresh = () => { size.clear(); shut = null; }; addEventListener('resize', fresh);
  const parts = [];                                              // подписи к узлам машины на виде этапа
  let cur = 'overview', hot = null;
  $('home').onclick = $('close').onclick = () => select('overview');
  const step = d => select(order[(order.indexOf(cur) + d + order.length) % order.length]);
  $('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
  // Камера: кнопки повторяют то, что делают мышь и пальцы
  for (const [id, fn] of [['turn-l', () => camera.turn(-.5)], ['turn-r', () => camera.turn(.5)], ['zoom-in', () => camera.zoom(-.35)], ['zoom-out', () => camera.zoom(.35)]]) $(id).onclick = fn;
  $('whole').onclick = () => camera.whole($('whole').getAttribute('aria-pressed') !== 'true');
  $('hint').textContent = matchMedia('(pointer: coarse)').matches ? 'Крутите пальцем, двумя — приближайте' : 'Тяните мышью, чтобы повернуть. Колесо приближает, правая кнопка двигает';
  addEventListener('keydown', e => { if (e.key === 'Escape') select('overview'); if (e.key === 'ArrowRight') cur === 'overview' ? select(order[0]) : step(1); if (e.key === 'ArrowLeft' && cur !== 'overview') step(-1); });

  function card(s) {
    $('card-num').textContent = s.order; $('card-title').textContent = s.name; $('card-text').textContent = tie(s.how_it_works);
    const dl = $('card-data'), gaps = el('ul'); dl.replaceChildren();
    dl.append(el('dt', '', 'Оборудование'), el('dd', '', s.equipment.join(', ')));
    for (const [name, f, unit] of [...(s.equipment_count ? [['Количество машин', s.equipment_count, '']] : []), ...[s.volume ?? []].flat().map(v => ['Объём', v, '']), ['Площадь', s.area_m2, ' м²'], ['Вложения', s.capex_mln_rub, ' млн ₽'], ['Люди', s.staff, ''], ['Энергия', s.energy, '']]) {
      if (!f) continue;
      if (f.value == null) { const li = el('li'); li.append(el('b', '', name)); if (f.note) li.append(tie(' — ' + f.note)); gaps.append(li); continue; }
      const dd = el('dd'); dd.append(el('strong', '', (f.status === 'оценка' && typeof f.value === 'number' ? 'около ' : '') + num(f.value) + unit), el('em', '', f.status === 'модель' ? 'финмодель' : f.status));
      if (f.note) dd.append(el('small', '', f.note)); if (name === 'Вложения') dd.append(el('small', '', data.plant.capex_mln_rub.note));
      dl.append(el('dt', '', f.shared_stages ? `Вложения: одна сумма на этапы ${f.shared_stages[0]}–${f.shared_stages.at(-1)}` : name), dd);
    }
    if (gaps.children.length) { const dd = el('dd', 'none'); dd.append(gaps); dl.append(el('dt', '', 'Пока нет данных'), dd); }
    if (s.risks?.length) { const dd = el('dd', 'none'), ul = el('ul'); for (const r of s.risks) ul.append(el('li', '', r)); dd.append(ul); dl.append(el('dt', '', 'Риски'), dd); }
    $('card').scrollTop = 0;
    $('parts').replaceChildren(); parts.length = 0;
    for (const [k, p] of Object.entries(stations[s.id].labels ?? {})) { const text = s.scene_labels?.[k]; if (!text) continue; const n = el('div', 'part', text); $('parts').append(n); parts.push([n, p]); }
  }
  return {
    show(id) {
      cur = id; fresh(); const s = byId[id]; $('note').textContent = data.plant.scene_note[s ? 'station' : 'overview']; document.body.dataset.view = s ? 'station' : 'overview';
      for (const k of order) { cells[k].toggleAttribute('data-on', k === id); k === id ? cells[k].setAttribute('aria-current', 'step') : cells[k].removeAttribute('aria-current'); }
      if (s) card(s); $('card').inert = !s; $('home').hidden = !s;
    },
    pressed: () => $('whole').getAttribute('aria-pressed') === 'true',
    whole(v) { $('whole').setAttribute('aria-pressed', v); $('whole').lastElementChild.textContent = v ? 'Заглянуть внутрь' : 'Здание целиком'; },
    used() { $('hint').dataset.used = ''; },
    hover(id) { if (id === hot) return; hot = id; for (const k of order) pins[k].toggleAttribute('data-hot', k === id); size.clear(); },
    pins(at, free) {
      const over = cur === 'overview', small = innerWidth < 820, k1 = small ? .3 : innerHeight / 1080, cardX = over || small ? innerWidth : $('card').offsetLeft;
      const list = over ? order.map(k => [pins[k], stations[k].pin, stations[k].stem]) : parts.map(([n, p]) => [n, p, p[3] ?? 45]);
      const placed = [];
      for (const [n, p, stem] of list) {
        let [x, y, back] = at(p.slice(0, 3)); const [w, h] = box(n), half = w / 2 + 6, down = stem < 0; let s = Math.round(stem * k1); const off = back || p.off || (over ? free && (x < -20 || x > innerWidth + 20 || y < -10 || y > innerHeight + 30) : x < 0 || x > innerWidth); n.style.visibility = off ? 'hidden' : ''; if (off) continue; const edge = !over && !small && x < cardX ? cardX : innerWidth; x = Math.min(edge - half, Math.max(half, x));
        const top = () => down ? y - s : y - s - h;                       // подписи не ложатся друг на друга
        for (let i = 0; i < 6; i++) { const u = top(), hit = placed.find(r => Math.abs(r.x - x) < (r.w + w) / 2 + 4 && u < r.top + r.h + 4 && u + h + 4 > r.top); if (!hit) break; s += down ? u - (hit.top + hit.h + 6) : u + h + 6 - hit.top; }
        placed.push({ x, top: top(), w, h });
        if (over && free) { shut ??= ['intro', 'bar', 'cam', 'note'].map(id => $(id).getBoundingClientRect()); const u = top() + h / 2; if (shut.some(r => x + w / 2 > r.left && x - w / 2 < r.right && u + h / 2 > r.top && u - h / 2 < r.bottom)) { n.style.visibility = 'hidden'; continue; } }   // под панелью метку не прочесть
        n.classList.toggle('down', down); n.style.zIndex = Math.max(1, Math.round(y - s));   // ножка метки не перечёркивает соседнюю подпись
        n.style.setProperty('--stem', Math.abs(s) + 'px');
        n.style.transform = `translate(${Math.round(x)}px, ${Math.round(y - s)}px) translate(-50%, ${down ? 0 : -100}%)`;
      }
    },
  };
}
