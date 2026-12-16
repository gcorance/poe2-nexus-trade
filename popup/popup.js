'use strict';

document.addEventListener('DOMContentLoaded', async () => {
  const verEl = document.getElementById('pop-ver');
  const statusEl = document.getElementById('pop-status');
  const biEl = document.getElementById('pop-bilingual');
  verEl.textContent = `v${chrome.runtime.getManifest().version}`;

  const { nexusSettings = {} } = await chrome.storage.local.get(['nexusSettings']);
  const curLang = nexusSettings.lang || 'zh-CN';
  biEl.checked = nexusSettings.bilingualSearch !== false;

  const langBtns = document.querySelectorAll('#pop-lang button');
  const syncLangUi = (lang) => {
    langBtns.forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  };
  syncLangUi(curLang);

  async function sendToActiveTradeTab(msg) {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && tab.url && /pathofexile\.com\/trade2/.test(tab.url)) {
      chrome.tabs.sendMessage(tab.id, msg).catch(() => {});
      return true;
    }
    return false;
  }

  langBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const lang = btn.dataset.lang;
      nexusSettings.lang = lang;
      await chrome.storage.local.set({ nexusSettings });
      syncLangUi(lang);
      await sendToActiveTradeTab({ action: 'NEXUS_SET_LANG', lang });
      statusEl.textContent = `已切换语言: ${lang}`;
    });
  });

  biEl.addEventListener('change', async () => {
    nexusSettings.bilingualSearch = biEl.checked;
    await chrome.storage.local.set({ nexusSettings });
    statusEl.textContent = biEl.checked ? '已开启中英双语识别' : '已切换为纯目标语言显示';
  });

  document.getElementById('pop-open-trade').addEventListener('click', () => {
    chrome.tabs.create({ url: 'https://www.pathofexile.com/trade2/search/poe2' });
  });

  document.getElementById('pop-open-hud').addEventListener('click', async () => {
    const ok = await sendToActiveTradeTab({ action: 'NEXUS_OPEN_DRAWER', tab: 'affix' });
    if (!ok) statusEl.textContent = '请先在 POE2 官方市集页面打开';
    else window.close();
  });

  document.getElementById('pop-open-fav').addEventListener('click', async () => {
    const ok = await sendToActiveTradeTab({ action: 'NEXUS_OPEN_DRAWER', tab: 'fav' });
    if (!ok) statusEl.textContent = '请先在 POE2 官方市集页面打开';
    else window.close();
  });

  document.getElementById('pop-check-upd').addEventListener('click', () => {
    statusEl.textContent = '正在检查热更新...';
    chrome.runtime.sendMessage({ action: 'NEXUS_CHECK_UPDATE' }, (resp) => {
      if (!resp || !resp.ok || !resp.status) {
        statusEl.textContent = '请先在页面控制台「热更新」中配置 GitHub 或更新链接';
        return;
      }
      const s = resp.status;
      if (s.error) {
        statusEl.textContent = `检查失败: ${s.error}`;
      } else if (s.hasExtUpdate && s.autoUpdateDiag?.isBlocked) {
        statusEl.textContent = `发现 v${s.remoteExtVersion}，但自动更新被拦截！请展开控制台「热更新」一键启用注册表策略。`;
        sendToActiveTradeTab({ action: 'NEXUS_OPEN_DRAWER', tab: 'update' });
      } else if (s.hasDataUpdate || s.hasExtUpdate) {
        statusEl.textContent = `发现新版本！词库:${s.remoteDataVersion} 插件:v${s.remoteExtVersion}`;
      } else {
        statusEl.textContent = `已是最新 (词库 ${s.localDataVersion})`;
      }
    });
  });
});
