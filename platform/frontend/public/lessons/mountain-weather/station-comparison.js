// The embedded and standalone editions read the same station archive and course journal.
window.geovoyaAccountReady.then(() => {
  const ledger = document.querySelector('#stations .station-ledger');
  const spread = ledger.querySelector('.ledger-spread');
  const result = ledger.querySelector('.ledger-foot strong');
  const save = ledger.querySelector('.ledger-foot button');
  const feedback = ledger.querySelector('.ledger-status');
  const key = window.geovoyaRecordKey('geovoya:scene-field-notes');
  const selected = [0, H.length - 1];
  let note = '';
  const leaves = ['观察站', '对照站'].map((label, side) => {
    const leaf = document.createElement('div');
    leaf.className = 'ledger-leaf';
    leaf.innerHTML = `<label>${label}<select></select></label>
      <img loading="lazy"><dl><div><dt>均温</dt><dd><span></span> <small>℃</small></dd></div>
      <div><dt>平均相对湿度</dt><dd><span></span> <small>%</small></dd></div></dl>`;
    const select = leaf.querySelector('select');
    H.forEach((height, i) => select.add(new Option(height + ' m', i)));
    select.addEventListener('change', () => pick(side, Number(select.value)));
    spread.append(leaf);
    return {select, image: leaf.querySelector('img'), values: leaf.querySelectorAll('dd span')};
  });

  function pick(side, index) {
    if (selected[1 - side] === index) selected[1 - side] = selected[side];
    selected[side] = index;
    render();
  }

  function readNotes() {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  }
  function reflectSaved() {
    let saved = false;
    try { saved = readNotes()['05'] === note; } catch { /* Saving provides feedback if storage is unavailable. */ }
    save.disabled = saved;
    save.textContent = saved ? '已记入手记' : '记入手记';
  }

  function render() {
    leaves.forEach(({select, image, values}, side) => {
      const i = selected[side];
      select.value = String(i);
      Array.from(select.options).forEach((option, j) => { option.disabled = j === selected[1 - side]; });
      image.src = 'assets/site' + H[i] + '.jpg';
      image.alt = H[i] + ' 米观测站现场照片';
      values[0].textContent = temps[i].toFixed(2);
      values[1].textContent = rh[i].toFixed(2);
    });
    const [low, high] = [...selected].sort((a,b) => H[a] - H[b]);
    const delta = temps[high] - temps[low];
    result.textContent = `两站海拔相差 ${H[high] - H[low]} m，高站均温${delta < 0 ? '低' : '高'} ${Math.abs(delta).toFixed(2)} ℃。`;
    note = selected.map(i => `${H[i]} m：均温 ${temps[i].toFixed(2)} ℃，平均相对湿度 ${rh[i].toFixed(2)}%`).join('；') + '。' + result.textContent;
    feedback.textContent = '';
    reflectSaved();
  }

  document.querySelectorAll('#mount .pin').forEach((pin,i) => pin.addEventListener('click', () => pick(0, i)));
  save.addEventListener('click', () => {
    try {
      const notes = readNotes();
      notes['05'] = note;
      localStorage.setItem(key, JSON.stringify(notes));
      reflectSaved();
    } catch {
      feedback.textContent = '未能保存到此浏览器，请复制两站读数。';
    }
  });
  window.addEventListener('storage', event => { if (event.key === key) reflectSaved(); });
  window.addEventListener('pageshow', reflectSaved);
  render();
});
