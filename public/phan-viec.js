// =====================================================================
// V01.01.12.26 – Khu "Gói & Thầu phụ" + trang "Thông báo" (tệp riêng, chỉ nối với app.js qua loaders / NHAP_LIEU)
//  Gói (dự trù TĐ1 của Thầu phụ / Vật tư / Máy móc / Nhân công) → các PHẦN VIỆC (dòng cố định TĐ1 → TĐ3)
//  Mỗi phần việc: Chưa có · Dự kiến · Đã ký HĐ (nối HĐ đầu vào). Tổng phần việc vượt gói -> máy chủ tự tăng gói + báo BKS / Lãnh đạo / Quản trị.
// =====================================================================
const PV = { du_an: null, nhom: 'thau_phu', d: null, mo: new Set() };
try { PV.nhom = localStorage.getItem('pv_nhom') || 'thau_phu'; } catch {}
const pvTien = (n) => (n === null || n === undefined || n === '' ? '—' : money(Math.round(Number(n) || 0)));
const pvTT = { chua: 'pv-s0', du_kien: 'pv-s1', da_ky: 'pv-s2' };
NHAP_LIEU.push('goitp');
loaders.goitp = () => pvTai();
loaders.thongbao = () => tbTai();

async function pvTai() {
  const sel = $('#pv-project');
  const ds = (await api('/api/du-an').catch(() => [])) || [];
  let bat = []; try { bat = await api('/api/phan-viec/bat'); } catch {}
  if (!PV.du_an || !ds.some((d) => d.id === PV.du_an)) { try { PV.du_an = Number(localStorage.getItem('pv_du_an')) || null; } catch {} }
  if (!ds.some((d) => d.id === PV.du_an)) PV.du_an = (ds.find((d) => bat.includes(d.id)) || ds[0])?.id || null;
  sel.innerHTML = ds.map((d) => `<option value="${d.id}" ${d.id === PV.du_an ? 'selected' : ''}>${esc(d.ma_du_an)} – ${esc(d.ten_du_an || '')}${bat.includes(d.id) ? ' ●' : ''}</option>`).join('');
  if (!PV.du_an) { $('#pv-body').innerHTML = '<div class="card"><p class="muted">Chưa có dự án.</p></div>'; return; }
  PV.d = await api(`/api/phan-viec?du_an=${PV.du_an}`);
  pvVe();
}
$('#pv-project')?.addEventListener('change', (e) => { PV.du_an = Number(e.target.value); try { localStorage.setItem('pv_du_an', String(PV.du_an)); } catch {} pvTai().catch((err) => alert(err.message)); });

function pvVe() {
  const D = PV.d; if (!D) return;
  $('#pv-nhom').innerHTML = Object.entries(D.nhom).map(([k, v]) => `<button type="button" data-pvnhom="${k}" class="${k === PV.nhom ? 'on' : ''}">${esc(v)}</button>`).join('');
  const dtTen = D.doi_tac[PV.nhom] || 'Thầu phụ';
  $('#pv-info').innerHTML = `Đồng, trước VAT · Phần việc là dòng cố định từ TĐ1 → TĐ3; ${esc(dtTen.toLowerCase())} đổi được về sau, có lịch sử.
    <span class="pv-leg"><span class="pv-st pv-s0">Chưa có</span> mới có dự trù <span class="pv-st pv-s1">Dự kiến</span> biết tên, chưa chốt <span class="pv-st pv-s2">Đã ký HĐ</span> nối HĐ đầu vào</span>`;
  const body = $('#pv-body');
  if (!D.bat) {
    body.innerHTML = `<div class="card pv-tat"><h3>Khu Gói &amp; Thầu phụ chưa bật cho dự án này</h3>
      <p class="muted">Bật để chia gói thành các phần việc (thầu phụ / nhà cung cấp dự kiến → ký HĐ). Dự án chưa bật vẫn nhập như cũ ở trang Chi phí. Bật / tắt không đổi số liệu.</p>
      ${D.sua ? '<button type="button" class="primary" data-pvbat="1">Bật cho dự án này</button>' : '<p class="muted small">Người nhập liệu (QS) hoặc Quản trị bật được.</p>'}</div>`;
    return;
  }
  const goi = D.goi.filter((g) => g.nhom === PV.nhom);
  const td1Khoa = ['trinh', 'duyet'].includes(D.td1_tt);
  const head = `<div class="pv-bar"><span class="muted small">${td1Khoa ? 'TĐ1 đã trình / duyệt → gói so với số hiện hành (TĐ1 + điều chỉnh TĐ2); vượt thì tự thêm đợt điều chỉnh TĐ2.' : 'TĐ1 đang lập → vượt gói thì tự tăng số gói TĐ1.'} Tăng gói của người nhập cần Quản trị / Lãnh đạo duyệt.</span>
    ${D.sua ? '<button type="button" class="sm" data-pvbat="0" title="Tắt khu này cho dự án (không xoá phần việc)">Tắt khu này</button>' : ''}</div>`;
  if (!goi.length) {
    body.innerHTML = `<div class="card">${head}<p class="muted">Nhóm <b>${esc(D.nhom[PV.nhom])}</b> chưa có gói. Tạo gói ở <a href="#" data-tab-go="cost">Nhập liệu › Chi phí</a> (② Dự trù / khoản → Khoản mới), rồi quay lại đây chia phần việc.</p></div>`;
    return;
  }
  const hdTen = (id) => { const h = D.hd.find((x) => x.id === id); return h ? `${h.so_ma}${h.doi_tac ? ' · ' + h.doi_tac : ''}` : ''; };
  let tongNhom = 0;
  const rows = goi.map((g) => {
    const ds = D.pv.filter((x) => x.goi_id === g.id);
    const G = td1Khoa ? g.hien_tai : g.td1, S = ds.reduce((a, x) => a + (Number(x.gia_tri) || 0), 0), con = G - S;
    tongNhom += G;
    const dong = ds.map((x) => `<tr class="pv-r" data-pv="${x.id}">
      <td class="pv-ten c-ten">${esc(x.ten)}${x.ghi_chu ? `<div class="muted small">${esc(x.ghi_chu)}</div>` : ''}</td>
      <td class="c-dt">${x.doi_tac ? esc(x.doi_tac) : '<span class="muted">— chưa có —</span>'}${x.trang_thai === 'da_ky' ? `<div class="small ${x.hd_id ? 'muted' : 'pv-warn'}">${x.hd_id ? 'HĐ ' + esc(hdTen(x.hd_id)) : 'chưa nối HĐ đầu vào'}</div>` : ''}</td>
      <td class="c-tt"><span class="pv-st ${pvTT[x.trang_thai]}">${esc(D.trang_thai[x.trang_thai])}</span>${x.trang_thai !== 'chua' && (x.gia_tri === null || x.gia_tri === undefined) ? ' <span class="muted small">chưa có giá</span>' : ''}</td>
      <td class="num c-gt">${pvTien(x.gia_tri)}${x.theo_hd ? '<div class="small muted" title="Phần việc đã ký HĐ – giá trị lấy theo HĐ đầu vào (HĐ + PL)">theo HĐ</div>' : ''}</td><td class="num muted c-pt">${G && x.gia_tri ? Math.round((x.gia_tri / G) * 100) + '%' : ''}</td>
      <td class="row-actions c-act">${D.sua ? `<button type="button" class="sm" data-pvsua="${x.id}">Sửa</button>` : ''}<button type="button" class="sm" data-pvls="${x.id}">Lịch sử</button>${D.sua ? `<button type="button" class="sm danger" data-pvxoa="${x.id}" title="Xoá (vẫn giữ lịch sử)">Xoá</button>` : ''}</td></tr>`).join('');
    return `<tbody class="pv-goi">
      <tr class="pv-g"><td colspan="3"><b>${esc(g.ten)}</b> <span class="muted small">(gói${g.tinh_trang === 'dong' ? ' · đã đóng' : ''}${td1Khoa && g.dc ? ` · TĐ1 ${pvTien(g.td1)} + điều chỉnh ${pvTien(g.dc)}` : ''})</span></td>
        <td class="num"><b>${pvTien(G)}</b></td><td class="num muted">100%</td>
        <td class="row-actions">${D.sua ? `<button type="button" class="sm primary" data-pvthem="${g.id}">+ Phần việc</button>` : ''}<button type="button" class="sm" data-pvlsg="${g.id}">Lịch sử gói</button></td></tr>
      ${dong}
      <tr class="pv-con ${con < 0 ? 'pv-vuot' : ''}"><td colspan="3">${con < 0 ? `⚠ Phần việc vượt gói <b>+${pvTien(-con)}</b> – gói tự tăng (đã báo BKS, Lãnh đạo, Quản trị)` : 'Còn lại chưa giao'}</td>
        <td class="num">${con < 0 ? '−' + pvTien(-con) : pvTien(con)}</td><td class="num muted">${G ? Math.round((con / G) * 100) + '%' : ''}</td><td></td></tr></tbody>`;
  }).join('');
  body.innerHTML = `<div class="card">${head}<div class="table-wrap"><table class="pv-table">
    <thead><tr><th>Phần việc</th><th>${esc(dtTen)}</th><th>Trạng thái</th><th class="num">Giá trị</th><th class="num">% gói</th><th></th></tr></thead>
    <tbody><tr class="pv-n"><td colspan="3">${esc(D.nhom[PV.nhom]).toUpperCase()} – tổng các gói</td><td class="num">${pvTien(tongNhom)}</td><td></td><td></td></tr></tbody>
    ${rows}</table></div></div>`;
}

// ---------- Hộp thêm / sửa phần việc ----------
function pvDlg() {
  let dlg = $('#pv-dlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'pv-dlg'; dlg.className = 'tp-dlg pv-dlg'; document.body.appendChild(dlg);
    dlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) dlg.close(); });
  }
  return dlg;
}
function pvMoForm(goiId, pvId) {
  const D = PV.d, x = pvId ? D.pv.find((y) => y.id === pvId) : null, g = D.goi.find((y) => y.id === (x ? x.goi_id : goiId)); if (!g) return;
  const dtTen = D.doi_tac[g.nhom] || 'Thầu phụ';
  const hds = D.hd.filter((h) => h.nhom === g.nhom);
  const ten = [...new Set([...D.pv.filter((y) => y.nhom === g.nhom).map((y) => y.doi_tac), ...hds.map((h) => h.doi_tac)].filter(Boolean))];
  const dlg = pvDlg();
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">${esc(D.nhom[g.nhom])} · gói "${esc(g.ten)}" · đồng, trước VAT</div><h3>${x ? 'Sửa phần việc' : 'Thêm phần việc'}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    <form id="pv-f" class="grid-form pv-form">
      <label class="pv-w2">Tên phần việc *<input name="ten" maxlength="200" required value="${esc(x?.ten || '')}" placeholder="VD: Mặt dựng kính, Cửa đi cửa sổ, Khung thép…"></label>
      <label>Trạng thái<select name="trang_thai">${Object.entries(D.trang_thai).map(([k, v]) => `<option value="${k}" ${(x?.trang_thai || 'chua') === k ? 'selected' : ''}>${esc(k === 'chua' ? 'Chưa có ' + dtTen.toLowerCase() : v)}</option>`).join('')}</select></label>
      <label data-pvdt>${esc(dtTen)} *<input name="doi_tac" maxlength="200" list="pv-dt-list" value="${esc(x?.doi_tac || '')}" placeholder="Tên ${esc(dtTen.toLowerCase())}"><datalist id="pv-dt-list">${ten.map((t) => `<option value="${esc(t)}">`).join('')}</datalist></label>
      <label>Giá trị (trước VAT)<input name="gia_tri" inputmode="decimal" value="${x?.gia_tri === null || x?.gia_tri === undefined ? '' : esc(money(x.gia_tri))}" placeholder="VD 50tr · 1,2 tỷ · để trống = chưa có giá"></label>
      <label data-pvhd>HĐ đầu vào<select name="hd_id"><option value="">— chưa nối —</option>${hds.map((h) => `<option value="${h.id}" ${x?.hd_id === h.id ? 'selected' : ''}>${esc(h.so_ma)}${h.doi_tac ? ' · ' + esc(h.doi_tac) : ''} · ${pvTien(h.gia_tri)}${h.goi_id && h.goi_id !== g.id ? ' (gắn gói khác)' : !h.goi_id ? ' (chưa gắn gói)' : ''}</option>`).join('')}</select></label>
      <div class="pv-w2 pv-taohd" data-pvhd2>${PV.cp && typeof taoHdChoGoi === 'function'
        ? (tdDangChon() === 2 && g.tinh_trang !== 'dong'
          ? `<span class="muted small">HĐ chưa có trong danh sách?</span> <button type="button" class="sm primary" data-pvtaohd="${g.id}">+ Tạo HĐ mới cho phần việc này</button> <span class="muted small">(nhập số HĐ, ngày ký, giá trị, VAT – như các HĐ khác; lưu xong phần việc tự nối HĐ)</span>`
          : `<span class="muted small">HĐ ký cho gói nhập ở <b>TĐ2</b>: chuyển sang TĐ2 rồi bấm <b>+ HĐ</b> ở dòng phần việc (hoặc mở lại hộp này ở TĐ2).</span>`)
        : ''}</div>
      <label class="pv-w2">Ghi chú<input name="ghi_chu" maxlength="500" value="${esc(x?.ghi_chu || '')}"></label>
      <div class="pv-w2 pv-xem" id="pv-xem"></div>
      <div class="pv-w2 form-actions"><button type="button" data-close>Huỷ</button><button type="submit" class="primary">${x ? 'Lưu' : '+ Thêm phần việc'}</button></div>
    </form>`;
  const f = $('#pv-f', dlg);
  const td1Khoa = ['trinh', 'duyet'].includes(D.td1_tt), G = td1Khoa ? g.hien_tai : g.td1;
  const cap = () => {
    const tt = f.trang_thai.value;
    $('[data-pvdt]', f).hidden = tt === 'chua'; $('[data-pvhd]', f).hidden = tt !== 'da_ky'; $('[data-pvhd2]', f).hidden = tt !== 'da_ky' || Boolean(f.hd_id.value);
    const raw = parseMoney(f.gia_tri.value), v = raw === '' || raw === '-' ? 0 : Number(raw);
    const khac = D.pv.filter((y) => y.goi_id === g.id && y.id !== x?.id).reduce((a, y) => a + (Number(y.gia_tri) || 0), 0), S = khac + (Number.isFinite(v) ? v : 0);
    const hd = tt === 'da_ky' && f.hd_id.value ? D.hd.find((h) => h.id === Number(f.hd_id.value)) : null;
    // V06.01.12.26: đã ký + nối HĐ -> giá trị theo HĐ (HĐ + PL), không nhập lại
    f.gia_tri.readOnly = Boolean(hd); f.gia_tri.title = hd ? 'Theo HĐ đầu vào (HĐ + PL) – đổi giá trị ở Chi phí › HĐ đầu vào' : '';
    $('#pv-xem', dlg).innerHTML = `Gói ${pvTien(G)} · các phần việc khác ${pvTien(khac)} · phần việc này ${pvTien(v)} → tổng <b>${pvTien(S)}</b>`
      + (S > G ? `<div class="pv-warn">⚠ Vượt gói +${pvTien(S - G)} → lưu xong gói sẽ <b>tự tăng</b>${can('duyet') ? '' : ' (chờ Quản trị / Lãnh đạo duyệt)'} và báo BKS, Lãnh đạo, Quản trị.</div>` : `<div class="muted">Còn lại chưa giao: ${pvTien(G - S)}</div>`)
      + (hd && hd.goi_id !== g.id ? '<div class="pv-warn">HĐ này chưa gắn vào gói này – vào Chi phí › HĐ đầu vào gắn gói để không tính trùng.</div>' : '')
      + (hd ? `<div class="muted">Giá trị theo HĐ ${esc(hd.so_ma)} (HĐ + PL): ${pvTien(hd.gia_tri)}</div>` : '');
  };
  f.addEventListener('input', cap); f.addEventListener('change', (e) => {
    if (['hd_id', 'trang_thai'].includes(e.target.name) && f.trang_thai.value === 'da_ky' && f.hd_id.value) { const h = D.hd.find((y) => y.id === Number(f.hd_id.value)); if (h) { f.gia_tri.value = money(h.gia_tri); if (h.doi_tac && !f.doi_tac.value.trim()) f.doi_tac.value = h.doi_tac; } }
    cap();
  });
  cap();
  dlg.querySelector('[data-pvtaohd]')?.addEventListener('click', () => {
    const goc = { doi_tac: f.doi_tac.value.trim(), gia_tri: f.gia_tri.value.trim(), ten: f.ten.value.trim() };
    if (!x) return alert('Lưu phần việc trước (trạng thái Dự kiến), rồi bấm + HĐ ở dòng phần việc để tạo HĐ.');
    dlg.close(); taoHdChoGoi(g.id, x.id);
    const e = $('#c-form')?.elements; if (!e) return;
    if (goc.doi_tac) e.doi_tac.value = goc.doi_tac;
    if (goc.gia_tri) { e.gia_tri.value = goc.gia_tri; e.gia_tri.dispatchEvent(new Event('input', { bubbles: true })); }
    if (e.hang_muc && goc.ten && !e.hang_muc.value.trim()) e.hang_muc.value = goc.ten;
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const raw = parseMoney(f.gia_tri.value);
    if (raw === '-' || (f.gia_tri.value.trim() && raw === '')) return alert('Giá trị không đọc được – gõ số, VD 50tr hoặc 50.000.000');
    const b = { du_an_id: PV.du_an, goi_id: g.id, ten: f.ten.value, trang_thai: f.trang_thai.value, doi_tac: f.doi_tac.value, gia_tri: raw === '' ? null : raw, hd_id: f.hd_id.value || null, ghi_chu: f.ghi_chu.value };
    try {
      const r = await api(x ? `/api/phan-viec/${x.id}` : '/api/phan-viec', { method: x ? 'PUT' : 'POST', body: JSON.stringify(b) });
      dlg.close(); await pvXong();
      if (r?.vuot) pvBao(r.vuot);
      tbDem();
    } catch (err) { alert(err.message); }
  });
  dlg.showModal(); f.ten.focus();
}
function pvBao(v) {
  document.querySelectorAll('.dy-toast').forEach((t) => t.remove());
  const t = document.createElement('div'); t.className = 'dy-toast pv-toast';
  t.innerHTML = v.giu ? `ⓘ ${esc(v.thong_diep)}` : v.giam ? `↓ Phần việc giảm → gói bớt phần đã tự tăng −${esc(pvTien(v.giam))} (${esc(v.td)}). ${esc(v.thong_diep)}` : `⚠ Phần việc vượt gói +${esc(pvTien(v.vuot))} (${esc(v.td)}). ${esc(v.thong_diep)}`;
  document.body.appendChild(t); setTimeout(() => t.classList.add('on'), 20); setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 400); }, 12000);
}
// ---------- Lịch sử ----------
async function pvLichSu(q, tieuDe) {
  const ds = await api('/api/phan-viec/lich-su?' + q);
  const dlg = pvDlg();
  dlg.innerHTML = `<div class="tp-dlg-head"><div><div class="muted small">Lịch sử (cũ → mới) · không xoá được</div><h3>${esc(tieuDe)}</h3></div><button class="ghost-dark" data-close title="Đóng (Esc)">✕</button></div>
    ${ds.length ? `<div class="pv-tl">${ds.map((x) => `<div class="pv-e ${/Vượt|Xoá/.test(x.hanh_dong) ? 'r' : ''}"><b>${esc(x.hanh_dong)}</b> · ${esc(x.noi_dung)}<div class="muted small">${esc(x.nguoi || '')} · ${esc(dt(x.luc))}</div></div>`).join('')}</div>` : '<p class="muted">Chưa có lịch sử.</p>'}`;
  dlg.showModal();
}

// V07.01.12.26: khu Gói & Thầu phụ gộp vào Chi phí › HĐ đầu vào – bấm trong hộp HĐ đầu vào thì làm trên dự án đang xem ở Chi phí, xong vẽ lại bảng
PV.cp = false;
async function pvXong() { if (PV.cp) { await loadCost(); } else await pvTai(); }
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-pvnhom],[data-pvbat],[data-pvthem],[data-pvsua],[data-pvxoa],[data-pvls],[data-pvlsg]'); if (!t) return;
  PV.cp = Boolean(t.closest('#tpn-dlg'));
  if (PV.cp) { try { PV.du_an = revProjectId; PV.d = await api(`/api/phan-viec?du_an=${revProjectId}`); } catch (err) { return alert(err.message); } }
  if (!PV.d) return;
  try {
    if (t.dataset.pvnhom) { PV.nhom = t.dataset.pvnhom; try { localStorage.setItem('pv_nhom', PV.nhom); } catch {} return pvVe(); }
    if (t.dataset.pvbat) {
      const bat = t.dataset.pvbat === '1';
      if (!bat && !confirm('Tắt khu Gói & Thầu phụ cho dự án này? Phần việc vẫn được giữ, bật lại là thấy.')) return;
      await api('/api/phan-viec/bat', { method: 'PUT', body: JSON.stringify({ du_an_id: PV.du_an, bat }) }); return pvTai();
    }
    if (t.dataset.pvthem) return pvMoForm(Number(t.dataset.pvthem), null);
    if (t.dataset.pvsua) return pvMoForm(null, Number(t.dataset.pvsua));
    if (t.dataset.pvxoa) {
      const x = PV.d.pv.find((y) => y.id === Number(t.dataset.pvxoa));
      if (!x || !confirm(`Xoá phần việc "${x.ten}"? Lịch sử vẫn được giữ.`)) return;
      const r = await api(`/api/phan-viec/${x.id}`, { method: 'DELETE' }); await pvXong(); if (r?.vuot) pvBao(r.vuot); return;
    }
    if (t.dataset.pvls) { const x = PV.d.pv.find((y) => y.id === Number(t.dataset.pvls)); return pvLichSu('pv=' + t.dataset.pvls, 'Phần việc "' + (x?.ten || '') + '"'); }
    if (t.dataset.pvlsg) { const g = PV.d.goi.find((y) => y.id === Number(t.dataset.pvlsg)); return pvLichSu('goi=' + t.dataset.pvlsg, 'Gói "' + (g?.ten || '') + '" – mọi phần việc'); }
  } catch (err) { alert(err.message); }
});

// =====================================================================
// THÔNG BÁO – Quản trị, Lãnh đạo, Ban Kiểm soát
// =====================================================================
const TB_ROLE = ['admin', 'lanh_dao', 'bks'];
async function tbDem() {
  if (!TB_ROLE.includes(ME?.role)) return;
  try { const d = await api('/api/thong-bao/dem', AUTO); const b = $('#tb-dem'); if (b) { b.textContent = d.n > 99 ? '99+' : String(d.n); b.hidden = !d.n; } } catch {}
}
setTimeout(tbDem, 1500); setTimeout(tbDem, 5000); setInterval(() => { if (document.visibilityState === 'visible') tbDem(); }, 30000);
async function tbTai() {
  const d = await api('/api/thong-bao');
  const chua = d.canh_bao.filter((x) => !x.da_doc).length;
  $('#tb-body').innerHTML = `
    <div class="tb-sec"><div class="tb-h"><h3>Cảnh báo <b class="dy-dem tb-n" ${chua ? '' : 'hidden'}>${chua}</b></h3>${chua ? '<button type="button" class="sm" data-tbdoc="all">✓ Đánh dấu đã đọc hết</button>' : ''}</div>
      ${d.canh_bao.length ? `<div class="tb-list">${d.canh_bao.map((x) => `<div class="tb-item ${x.da_doc ? '' : 'moi'}">
        <div class="tb-t"><b>${esc(x.tieu_de)}</b><div>${esc(x.noi_dung)}</div><div class="muted small">${esc(x.nguoi || '')} · ${esc(dt(x.luc))}</div></div>
        <div class="tb-a">${x.du_an_id ? `<button type="button" class="sm" data-tbgo="${x.du_an_id}">Xem gói</button>` : ''}${x.da_doc ? '' : `<button type="button" class="sm" data-tbdoc="${x.id}">✓ Đã đọc</button>`}</div></div>`).join('')}</div>` : '<p class="muted">Chưa có cảnh báo.</p>'}
    </div>
    <div class="tb-sec"><div class="tb-h"><h3>Chi phí đang chờ duyệt <b class="dy-dem tb-n" ${d.tong_cho ? '' : 'hidden'}>${d.tong_cho}</b></h3>${d.la_duyet && d.tong_cho ? '<button type="button" class="sm primary" data-tab-go="duyet">Mở trang Duyệt ›</button>' : ''}</div>
      ${d.cho_duyet.length ? `<div class="table-wrap"><table class="tb-t"><thead><tr><th>Thời gian</th><th>Người nhập</th><th>Thao tác</th><th>Đối tượng · Dự án</th><th>Nội dung</th><th class="num">Số tiền</th></tr></thead><tbody>
        ${d.cho_duyet.map((x) => `<tr><td class="small">${esc(dt(x.at))}</td><td>${esc(x.ho_ten_nhap || x.nguoi_nhap || '')}</td><td>${esc(x.hanh_dong)}</td><td>${esc(x.doi_tuong)}${x.du_an ? ' · <b>' + esc(x.du_an) + '</b>' : ''}</td><td class="small">${esc(x.noi_dung)}</td><td class="num">${x.so_tien === null || x.so_tien === undefined ? '' : pvTien(x.so_tien)}</td></tr>`).join('')}
      </tbody></table></div>${d.la_duyet ? '' : '<p class="muted small">Ban Kiểm soát xem để theo dõi; Quản trị / Lãnh đạo duyệt ở trang Duyệt.</p>'}` : '<p class="muted">Không có khoản chi phí nào chờ duyệt.</p>'}
    </div>`;
  tbDem();
}
document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-tbdoc],[data-tbgo]'); if (!t) return;
  try {
    if (t.dataset.tbdoc) { await api('/api/thong-bao/doc', { method: 'POST', body: JSON.stringify(t.dataset.tbdoc === 'all' ? { tat_ca: true } : { ids: [Number(t.dataset.tbdoc)] }) }); return tbTai(); }
    if (t.dataset.tbgo) { PV.du_an = Number(t.dataset.tbgo); try { localStorage.setItem('pv_du_an', String(PV.du_an)); } catch {} return showTab('goitp'); }
  } catch (err) { alert(err.message); }
});
