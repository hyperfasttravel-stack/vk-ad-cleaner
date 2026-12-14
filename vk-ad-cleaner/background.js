chrome.commands.onCommand.addListener(async (command) => {
  const tabs = await chrome.tabs.query({ url: ["*://*about:sanitized*", "*://*.vk.ru/*"] });
  if (!tabs.length) return;
  const targetTab = tabs.find((t) => t.audible) || tabs[0];
  chrome.tabs.sendMessage(targetTab.id, { action: command }).catch(() => {});
});
