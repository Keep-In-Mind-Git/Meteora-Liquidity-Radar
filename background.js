// Этот обработчик всегда открывает сайдбар при клике
chrome.action.onClicked.addListener(async (tab) => {
  console.log("Клик по иконке расширения, открываю сайдбар...");
  await chrome.sidePanel.open({ tabId: tab.id });
});

// Этот обработчик будет слушать запросы от сайдбара
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Получено сообщение:", request);
  
  if (request.action === "test") {
    console.log("Тестовое сообщение получено");
    sendResponse({ success: true, message: "Background script работает!" });
    return true;
  }
  
  if (request.action === "request_token_info") {
    console.log("Запрос информации о токене...");
    chrome.tabs.query({ active: true, currentWindow: true }, async (tabs) => {
      const activeTab = tabs[0];
      console.log("Активная вкладка:", activeTab);
      
      if (activeTab && activeTab.url && activeTab.url.includes("gmgn.ai")) {
        console.log("Отправляю сообщение в content script...");
        
        try {
          // Сначала попробуем принудительно инжектировать content script
          await chrome.scripting.executeScript({
            target: { tabId: activeTab.id },
            files: ['content.js']
          });
          console.log("Content script инжектирован через scripting API");
        } catch (error) {
          console.log("Ошибка при инжекции content script:", error);
        }
        
        // Отправляем сообщение контент-скрипту на этой вкладке
        chrome.tabs.sendMessage(activeTab.id, { action: "fetch_token_info" }, (response) => {
          console.log("Ответ от content script:", response);
          
          // Проверяем, есть ли ошибка
          if (chrome.runtime.lastError) {
            console.log("Ошибка при отправке сообщения:", chrome.runtime.lastError);
            sendResponse({ 
              success: false, 
              error: "Content script не отвечает: " + chrome.runtime.lastError.message 
            });
            return;
          }
          
          // Пересылаем ответ обратно в сайдбар
          sendResponse(response);
        });
      } else {
        console.log("Не на странице GMGN");
        sendResponse({ success: false, error: "Not on GMGN page" });
      }
    });
    return true; 
  }
});