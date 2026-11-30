/* Console administrateur séparée — The Golden Beast */
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  let admin = localStorage.getItem('cr_admin') || 'Youssef';
  $('#admin-nick').value = admin;

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Thème de la console : gris clair par défaut, ou sombre au choix (règle 67). */
  async function loadAdminResets() {
    const box = $('#admin-reset-list');
    if (!box) return;
    try {
      const data = await api('/api/member/reset/list?' + qs());
      const list = data.requests || [];
      box.innerHTML = list.length ? list.map(r => {
        const label = r.status === 'pending' ? '⏳ En attente' : r.status === 'approved' ? '✅ Approuvée' : '❌ Refusée';
        return `<div class="admin-row"><div><b>${esc(r.nick)}</b><br><small>${esc(r.email || '')} · ${label} · ${esc(r.code)}</small></div>
          ${r.status === 'pending' ? `<button class="btn small primary" data-admin-reset-ok="${r.id}">Approuver</button>
          <button class="btn small danger" data-admin-reset-no="${r.id}">Refuser</button>` : ''}</div>`;
      }).join('') : '<p>Aucune demande en attente.</p>';
      box.querySelectorAll('[data-admin-reset-ok],[data-admin-reset-no]').forEach(b => b.addEventListener('click', async () => {
        const approve = !!b.dataset.adminResetOk;
        try {
          const r = await post('/api/member/reset-decide', {
            id: Number(approve ? b.dataset.adminResetOk : b.dataset.adminResetNo), approve
          });
          toast(approve ? 'Demande approuvée.' : (r.error || 'Demande refusée.'));
          loadAdminResets();
        } catch (e) { toast(e.message); }
      }));
    } catch (e) { box.textContent = e.message; }
  }
  const btnResetRefresh = $('#btn-reset-refresh');
  if (btnResetRefresh) btnResetRefresh.addEventListener('click', loadAdminResets);
  loadAdminResets();

  const setMaster = msg => { const s = $('#master-status'); if (s) s.textContent = msg; };
  const btnDelete = $('#btn-master-delete');
  if (btnDelete) btnDelete.addEventListener('click', async () => {
    const id = ($('#master-msg-id') || {}).value;
    if (!id) return setMaster('Entrez un identifiant de message.');
    if (!window.confirm('Supprimer définitivement le message #' + id + ' ?')) return;
    try {
      const r = await post('/api/online/admin/delete', { id: Number(id) });
      setMaster(r.ok ? 'Message #' + id + ' supprimé.' : (r.error || 'Erreur'));
    } catch (e) { setMaster(e.message); }
  });
  const btnDeleteAll = $('#btn-master-delete-all');
  if (btnDeleteAll) btnDeleteAll.addEventListener('click', async () => {
    if (!window.confirm('SUPPRIMER TOUS LES MESSAGES ? Cette action est définitive.')) return;
    try {
      const r = await post('/api/online/admin/delete-all', { confirm: true });
      setMaster(r.ok ? r.deleted + ' message(s) supprimé(s).' : (r.error || 'Erreur'));
    } catch (e) { setMaster(e.message); }
  });
  const btnArchiveAll = $('#btn-master-archive-all');
  if (btnArchiveAll) btnArchiveAll.addEventListener('click', async () => {
    try {
      const r = await post('/api/online/admin/archive-all', {});
      setMaster(r.ok ? r.archived + ' message(s) archivé(s).' : (r.error || 'Erreur'));
    } catch (e) { setMaster(e.message); }
  });

  const copyLink = $('#btn-copy-link');
  if (copyLink) copyLink.addEventListener('click', async () => {
    const v = ($('#stream-link') || {}).value || 'https://yousseftuto14.github.io/golden-beast-downloads.html';
    try { await navigator.clipboard.writeText(v); toast('Lien copié'); }
    catch (e) { window.prompt('Copiez le lien :', v); }
  });
  $$('[data-stream]').forEach(b => b.addEventListener('click', () => {
    window.open(b.dataset.stream, '_blank', 'noopener');
  }));

  let lightTheme = (localStorage.getItem('cr_admin_theme') || 'clair') === 'clair';
  function paintTheme() {
    document.body.classList.toggle('theme-light', lightTheme);
    const btn = $('#btn-theme');
    if (btn) btn.textContent = lightTheme ? '🌙 Sombre' : '☀️ Clair';
  }
  paintTheme();
  const themeBtn = $('#btn-theme');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    lightTheme = !lightTheme;
    localStorage.setItem('cr_admin_theme', lightTheme ? 'clair' : 'sombre');
    paintTheme();
  });
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.remove('hidden');
    clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.add('hidden'), 2800);
  }
  function qs(params) { return 'admin=' + encodeURIComponent(admin) + (params ? '&' + params : ''); }
  async function api(path, options) {
    const opts = Object.assign({}, options || {});
    opts.headers = Object.assign({}, opts.headers || {});
    // Jeton de session déjà présent sur cet appareil : il n'est jamais saisi
    // dans l'interface, jamais affiché et jamais renvoyé dans une réponse.
    const token = localStorage.getItem('cr_admin_token');
    if (token) opts.headers['X-Admin-Token'] = token;
    const res = await fetch(path, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
    return data;
  }
  async function post(path, body) {
    return api(path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ admin }, body || {}))
    });
  }

  $('#btn-login').addEventListener('click', async () => {
    admin = $('#admin-nick').value.trim() || 'Youssef';
    try {
      const login = await api('/api/admin/login', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: $('#admin-password').value })
      });
      localStorage.setItem('cr_admin_token', login.token);
      await api('/api/admin/overview?' + qs());
      localStorage.setItem('cr_admin', admin);
      $('#login').classList.add('hidden');
      $('#console').classList.remove('hidden');
      loadAll();
    } catch (e) { $('#login-error').textContent = e.message; }
  });
  (async () => {
    if (!localStorage.getItem('cr_admin_token')) return;
    try {
      await api('/api/admin/overview?' + qs());
      $('#login').classList.add('hidden');
      $('#console').classList.remove('hidden');
      loadAll();
    } catch (e) { localStorage.removeItem('cr_admin_token'); }
  })();

  $('#btn-logout').addEventListener('click', () => {
    localStorage.removeItem('cr_admin');
    localStorage.removeItem('cr_admin_token');
    $('#console').classList.add('hidden');
    $('#login').classList.remove('hidden');
  });

  $$('.sidebar nav button').forEach(b => b.addEventListener('click', () => {
    $$('.sidebar nav button').forEach(x => x.classList.toggle('active', x === b));
    $$('.panel').forEach(p => p.classList.toggle('active', p.dataset.panel === b.dataset.panel));
    $('#panel-title').textContent = b.textContent.trim();
    loadPanel(b.dataset.panel);
  }));
  $$('[data-go-panel]').forEach(b => b.addEventListener('click', () => {
    const target = $$('.sidebar nav button').find(x => x.dataset.panel === b.dataset.goPanel);
    if (target) target.click();
  }));

  function loadPanel(name) {
    if (name === 'overview') loadOverview();
    if (name === 'members') loadMembers();
    if (name === 'messages') loadMessages();
    if (name === 'tournaments') loadTournaments();
    if (name === 'maintenance') loadMaintenance();
    if (name === 'interface') loadSettings();
    if (name === 'master') loadAdminResets();
    if (name === 'devtools') $('#endpoint-output').textContent = '—';
  }
  function loadAll() { loadPanel('overview'); loadPanel('members'); loadPanel('messages'); loadPanel('tournaments'); loadPanel('maintenance'); loadPanel('interface'); }

  async function loadOverview() {
    try {
      const d = await api('/api/admin/overview?' + qs());
      const cards = [
        ['Membres', d.members], ['En ligne', d.online], ['Messages', d.messages],
        ['Archivés', d.archived], ['Tournois', d.tournaments], ['Bannis', d.bans], ['Mutes', d.mutes],
      ];
      $('#overview-stats').innerHTML = cards.map(([k, v]) => `<div class="stat"><b>${v}</b><small>${k}</small></div>`).join('');
      $('#overview-json').textContent = JSON.stringify({
        version: d.version, maintenance: d.maintenance.maintenance,
        finder: d.finder, serverTime: new Date(d.serverTime * 1000).toLocaleString('fr-FR')
      }, null, 2);
      $('#admin-status').textContent = '● Connecté · ' + admin;
    } catch (e) { toast(e.message); }
  }

  async function loadMembers() {
    try {
      const list = await api('/api/admin/members?' + qs());
      const isSelf = m => String(m.nick || '').toLowerCase() === String(admin || '').toLowerCase();
      const label = { 0: 'Membre', 1: 'Chef I', 2: 'Chef II', 3: 'Chef III', 4: 'Chef IV', 5: 'Admin' };
      $('#members-body').innerHTML = list.length ? list.map(m => `
        <tr><td><span class="presence-dot ${m.online ? 'online' : ''}" title="${m.online ? 'En ligne' : 'Hors ligne'}"></span><b>${esc(m.nick)}</b>${m.demo ? '<span class="badge">DÉMO</span>' : ''}<br><small>${m.ip ? 'IP ' + esc(m.ip) : ''}</small></td>
          <td><span class="badge ${m.level === 5 ? 'gold' : m.level > 0 ? 'green' : ''}">${label[m.level] || 'Membre'}</span></td>
          <td>${m.banned ? '<span class="badge red">Banni</span>' : m.online ? '<span class="badge green">En ligne</span>' : '<span class="badge">Vu ' + m.secondsAgo + 's</span>'} ${m.muted ? '<span class="badge red">Mute</span>' : ''}</td>
          <td>
            ${isSelf ? '' : `<button class="btn small" data-a="mute" data-n="${esc(m.nick)}">Mute</button>`}
            <button class="btn small" data-a="unmute" data-n="${esc(m.nick)}">Unmute</button>
            ${isSelf ? '' : `<button class="btn small danger" data-a="ban" data-n="${esc(m.nick)}">Ban</button>`}
            <button class="btn small" data-a="unban" data-n="${esc(m.nick)}">Unban</button>
            ${isSelf ? '' : `<button class="btn small" data-a="approve" data-n="${esc(m.nick)}">✅ Accepter</button>`}
            ${isSelf ? '' : `<button class="btn small" data-a="kick" data-n="${esc(m.nick)}">🚪 Faire sortir</button>`}
            ${isSelf ? '' : `<button class="btn small danger" data-a="delete-member" data-n="${esc(m.nick)}">🗑 Supprimer</button>`}
          </td></tr>`).join('') : '<tr><td colspan="4">Aucun membre.</td></tr>';
      $$('#members-body button').forEach(b => b.addEventListener('click', async () => {
        const action = b.dataset.a, nick = b.dataset.n;
        try {
          if (action === 'approve') await post('/api/member/approve', { nick });
          else if (action === 'kick') await post('/api/member/kick', { nick });
          else if (action === 'delete-member') {
            if (!window.confirm('Supprimer définitivement ' + nick + ' et ses messages ?')) return;
            await post('/api/member/delete', { nick, confirm: true });
          }
          else await api('/api/online/admin/' + action, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ admin, target: nick, minutes: 60 })
          });
          toast(action + ' : ' + nick); loadMembers();
        } catch (e) { toast(e.message); }
      }));
    } catch (e) { toast(e.message); }
  }
  $('#btn-members-refresh').addEventListener('click', loadMembers);
  $('#btn-promote').addEventListener('click', async () => {
    const target = $('#promo-nick').value.trim(), level = Number($('#promo-level').value);
    if (!target) return toast('Saisissez un pseudo.');
    try { await post('/api/roles/promote', { target, level }); toast('Grade appliqué à ' + target); $('#promo-nick').value = ''; loadMembers(); }
    catch (e) { toast(e.message); }
  });

  async function loadMessages() {
    try {
      const list = await api('/api/admin/messages?' + qs() + '&limit=80');
      $('#messages-body').innerHTML = list.length ? list.map(m => `
        <tr><td>${m.id}</td><td>${esc(m.nick)}</td><td>${esc(m.type)}</td><td>${esc(m.channel)}</td>
          <td>${esc((m.text || m.file || '').slice(0, 60))}</td>
          <td>${m.pinned ? '<span class="badge gold">📌</span>' : ''} ${m.is_archived ? '<span class="badge">Archivé</span>' : ''}
            <button class="btn small" data-arch="${m.id}">Archiver</button>
            ${m.pinned ? `<button class="btn small" data-unpin="${m.id}">Désépingler</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="6">Aucun message.</td></tr>';
      $$('#messages-body [data-arch]').forEach(b => b.addEventListener('click', async () => {
        try { await post('/api/admin/messages/' + b.dataset.arch + '/archive', {}); toast('Message archivé'); loadMessages(); }
        catch (e) { toast(e.message); }
      }));
      $$('#messages-body [data-unpin]').forEach(b => b.addEventListener('click', async () => {
        try { await post('/api/admin/messages/' + b.dataset.unpin + '/unpin', {}); toast('Message désépinglé'); loadMessages(); }
        catch (e) { toast(e.message); }
      }));
    } catch (e) { toast(e.message); }
  }
  $('#btn-messages-refresh').addEventListener('click', loadMessages);

  async function loadTournaments() {
    try {
      const list = await api('/api/tournaments');
      $('#tournaments-body').innerHTML = list.length ? list.map(t => `
        <tr><td>${esc(t.title)}</td><td><code>${esc(t.tag)}</code></td><td>${esc(t.mode || '1v1')}</td>
          <td>${t.winner ? esc(t.winner) : '—'}</td>
          <td>${t.pinned ? '<span class="badge gold">📌</span>' : ''}
            <button class="btn small" data-pin="${t.id}">Épingler</button>
            <button class="btn small" data-win="${t.id}">Gagnant</button>
            <button class="btn small danger" data-del="${t.id}">Supprimer</button></td></tr>`).join('') : '<tr><td colspan="5">Aucun tournoi.</td></tr>';
      $$('#tournaments-body [data-pin]').forEach(b => b.addEventListener('click', async () => {
        try { await api('/api/tournaments/' + b.dataset.pin + '/pin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ admin }) }); toast('Tournoi épinglé'); loadTournaments(); }
        catch (e) { toast(e.message); }
      }));
      $$('#tournaments-body [data-win]').forEach(b => b.addEventListener('click', async () => {
        const winner = window.prompt('Gagnant :'); if (!winner) return;
        try { await post('/api/tournaments/' + b.dataset.win + '/result', { winner }); toast('Gagnant enregistré'); loadTournaments(); }
        catch (e) { toast(e.message); }
      }));
      $$('#tournaments-body [data-del]').forEach(b => b.addEventListener('click', async () => {
        if (!window.confirm('Supprimer ce tournoi ?')) return;
        try { await api('/api/admin/tournaments/' + b.dataset.del + '?admin=' + encodeURIComponent(admin), { method: 'DELETE' }); toast('Tournoi supprimé'); loadTournaments(); }
        catch (e) { toast(e.message); }
      }));
    } catch (e) { toast(e.message); }
  }
  $('#btn-tournaments-refresh').addEventListener('click', loadTournaments);
  $('#btn-finder-refresh-admin').addEventListener('click', async () => {
    try { await post('/api/admin/finder/refresh', {}); toast('Cache du finder vidé — relancez la recherche dans l\'application'); }
    catch (e) { toast(e.message); }
  });

  async function loadMaintenance() {
    try {
      const d = await api('/api/maintenance');
      $('#maint-enabled').checked = !!d.maintenance;
      $('#maint-full').checked = !!d.full;
      $('#maint-message').value = d.message || 'THE GOLDEN BEAST est en maintenance';
      renderPreview();
    } catch (e) { toast(e.message); }
  }
  function renderPreview() {
    const msg = $('#maint-message').value.trim();
    $('#maint-preview').innerHTML = msg.toUpperCase().startsWith('THE GOLDEN BEAST')
      ? '<b style="font-size:34px">THE GOLDEN BEAST</b><br><span style="font-family:Inter;font-size:12px">est en maintenance</span>'
      : esc(msg);
  }
  $('#maint-message').addEventListener('input', renderPreview);
  $('#btn-maint-apply').addEventListener('click', async () => {
    try {
      await post('/api/maintenance', {
        maintenance: $('#maint-enabled').checked,
        full: $('#maint-full').checked,
        message: $('#maint-message').value.trim()
      });
      toast('Maintenance mise à jour'); loadOverview();
    } catch (e) { toast(e.message); }
  });

  async function loadSettings() {
    try {
      const s = await api('/api/admin/settings?' + qs());
      $('#set-accent').value = s.accent || '#d99a09';
      $('#set-banner').value = s.bannerText || '';
      $('#set-welcome').value = s.welcome || '';
    } catch (e) { toast(e.message); }
  }
  $('#btn-settings-save').addEventListener('click', async () => {
    try {
      await post('/api/admin/settings', {
        accent: $('#set-accent').value, bannerText: $('#set-banner').value, welcome: $('#set-welcome').value
      });
      toast('Interface enregistrée');
    } catch (e) { toast(e.message); }
  });

  $('#btn-endpoint').addEventListener('click', async () => {
    try {
      const path = $('#endpoint-select').value;
      const data = await api(path);
      $('#endpoint-output').textContent = JSON.stringify(data, null, 2).slice(0, 3000);
    } catch (e) { $('#endpoint-output').textContent = e.message; }
  });

  setInterval(() => {
    if (!$('#console').classList.contains('hidden')) {
      $('#clock').textContent = new Date().toLocaleTimeString('fr-FR');
      if ($('.panel.active').dataset.panel === 'overview') loadOverview();
      if ($('.panel.active').dataset.panel === 'members') loadMembers();
    }
  }, 12000);
})();
