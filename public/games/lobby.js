// Làm gọn riêng màn hình vào game. Không can thiệp trạng thái hay logic câu hỏi.
(() => {
  const selectors = '#view-lobby, #lobbyPanel, #viewSetup, #view-home, #screenStart, #screenIntro, #viewStart';
  const introductions = [...document.querySelectorAll(selectors)];
  if (!introductions.length) return;

  const outdated = /chế độ (demo|chạy thử|thử nghiệm) cục bộ|chưa kết nối máy chủ|chưa cấu hình cơ sở dữ liệu|cấu hình (supabase|firebase|máy chủ)|hệ thống bảo mật danh tính|hệ thống cấp mã id nội bộ|bảo vệ dữ liệu cá nhân|bảo vệ quyền riêng tư|họ tên đầy đủ chỉ (hiển thị|dành) cho giáo viên|bảng xếp hạng công khai chỉ|việc nhập họ tên không tự xác thực|đối chiếu danh sách.*csv/i;
  for (const intro of introductions) {
    for (const item of intro.querySelectorAll('p, li')) {
      if (outdated.test(item.textContent || '')) item.hidden = true;
    }
  }

  const modalPrivacy = document.getElementById('privacyHint');
  if (modalPrivacy) modalPrivacy.hidden = true;

  for (const input of document.querySelectorAll('#studentAlias, #input-student-nickname, #playerNickInput')) {
    const field = input.closest('div');
    if (!field || ![...introductions, document.getElementById('setupModal')].some((intro) => intro?.contains(field))) continue;
    field.classList.add('biolab-entry-optional');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'biolab-entry-more';
    toggle.textContent = 'Thêm biệt danh (tùy chọn)';
    toggle.setAttribute('aria-expanded', 'false');
    field.insertAdjacentElement('beforebegin', toggle);
    toggle.addEventListener('click', () => {
      const expanded = field.classList.toggle('biolab-entry-open');
      toggle.textContent = expanded ? 'Ẩn biệt danh' : 'Thêm biệt danh (tùy chọn)';
      toggle.setAttribute('aria-expanded', String(expanded));
    });
  }

  const gridSize = document.querySelector('#setupModal [data-grid]')?.parentElement?.parentElement;
  if (gridSize) {
    gridSize.classList.add('biolab-entry-optional');
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'biolab-entry-more';
    toggle.textContent = 'Tùy chỉnh kích thước lưới';
    toggle.setAttribute('aria-expanded', 'false');
    gridSize.insertAdjacentElement('beforebegin', toggle);
    toggle.addEventListener('click', () => {
      const expanded = gridSize.classList.toggle('biolab-entry-open');
      toggle.setAttribute('aria-expanded', String(expanded));
    });
  }
})();
