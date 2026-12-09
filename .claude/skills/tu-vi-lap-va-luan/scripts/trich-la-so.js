// Chạy trong trang kết quả tuvi.vn (javascript_tool). Trả về JSON chuỗi: mọi ô cung + ô giữa.
// Tự tick 3 ô còn thiếu rồi đợi DOM cập nhật. Chỉ lấy phần tử đang hiển thị (bỏ .d-none).
(async () => {
  for (const id of ['click-tu-hoa-phai','click-an-sao-luu-dai-van','click-an-sao-luu-tu-duc']) {
    const e = document.getElementById(id); if (e && !e.checked) e.click();
  }
  await new Promise(r => setTimeout(r, 1000));
  const vis = e => !e.closest('.d-none') && e.offsetParent !== null;
  const leaves = root => [...root.querySelectorAll('*')]
    .filter(e => e.children.length === 0 && e.textContent.trim() && vis(e))
    .map(e => ({ t: e.textContent.trim().replace(/\s+/g, ' '),
                 c: e.className.toString().replace(/\s+/g, '.'),
                 p: e.parentElement.className.toString().replace(/\s+/g, '.') }));
  // Chữ lẻ nằm cạnh thẻ con (vd <p><span>Hóa Lộc</span> - Phúc Đức</p>): cây "chỉ lấy lá" làm rơi → lấy riêng
  const loose = root => [...root.querySelectorAll('*')].filter(e => e.children.length > 0 && vis(e))
    .flatMap(e => [...e.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim())
      .map(n => ({ t: n.textContent.trim().replace(/\s+/g, ' '), tag: e.className.toString().replace(/\s+/g, '.'), full: e.textContent.trim().replace(/\s+/g, ' ') })));
  const cung = [...document.querySelectorAll('td.cung')].map(td => ({
    id: td.id, items: leaves(td), loose: loose(td),
    // phi hóa theo can cung: "Hóa Lộc - <cung đích>"; "Tự Hóa X" = tự hóa
    phiHoa: [...td.querySelectorAll('p.font-italic')].filter(vis).map(p => p.textContent.trim().replace(/\s+/g, ' ')),
    // Tuần/Triệt nằm TRÊN ĐƯỜNG VIỀN giữa hai cung: lớp vị trí cho biết viền nào → PHẢI đối chiếu ảnh chụp
    tuan: td.querySelector('#tuan')?.className.toString() || null,
    triet: td.querySelector('#triet')?.className.toString() || null,
    anCuaDom: td.querySelectorAll('.d-none').length }));
  const centerTd = document.querySelector('td.thien-ban');
  return JSON.stringify({
    // KHÔNG trả location.href: URL có tham số ngày sinh, công cụ chặn kết quả chứa nó
    checked: ['click-tu-hoa-phai','click-an-sao-luu-dai-van','click-an-sao-luu-tu-duc'].map(i => document.getElementById(i)?.checked),
    center: centerTd ? centerTd.innerText.replace(/\n+/g, ' | ') : null,
    cung
  });
})()
