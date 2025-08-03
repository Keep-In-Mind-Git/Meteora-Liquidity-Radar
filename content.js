console.log("Content script загружен на странице:", window.location.href);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log("Content script получил сообщение:", request);
  
  if (request.action === "fetch_token_info") {
    console.log("Начинаю парсинг токена...");
    
    // Проверяем, что мы на странице токена
    if (!window.location.href.includes("/sol/token/")) {
      console.log("Не на странице токена, возвращаем ошибку");
      sendResponse({ 
        success: false, 
        error: "Not on token page",
        data: {
          name: "Not on token page",
          address: null,
          logo: null
        }
      });
      return;
    }
    
    const tokenInfo = {
      name: null,
      address: null,
      logo: null
    };

    try {
      // Пробуем несколько способов получения названия токена
      let nameElement = null;
      
      // Способ 1: XPath (оригинальный)
      const nameXPath = '/html/body/div[1]/div[2]/div[1]/main/div[2]/div/div[1]/div[1]/div[1]/div[3]/div[1]/div[1]/div/span';
      nameElement = document.evaluate(nameXPath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
      
      // Способ 2: Если XPath не сработал, ищем по CSS селекторам
      if (!nameElement) {
        nameElement = document.querySelector('h1, .token-name, [data-testid="token-name"], .token-title');
      }
      
      // Способ 3: Ищем по текстовому содержимому
      if (!nameElement) {
        const allSpans = document.querySelectorAll('span');
        for (let span of allSpans) {
          if (span.textContent && span.textContent.length > 0 && span.textContent.length < 50) {
            // Проверяем, что это похоже на название токена
            if (!span.textContent.includes('$') && !span.textContent.includes('%') && !span.textContent.includes('@')) {
              nameElement = span;
              break;
            }
          }
        }
      }

      if (nameElement) {
        tokenInfo.name = nameElement.textContent.trim();
        console.log("Название токена найдено:", tokenInfo.name);
      } else {
        console.log("Название токена не найдено");
      }

      // Адрес токена из URL (самый надежный способ)
      const urlParts = window.location.href.split('/');
      tokenInfo.address = urlParts[urlParts.length - 1];
      // Убираем query string и hash
      tokenInfo.address = tokenInfo.address.split('?')[0].split('#')[0];
      console.log("Адрес токена для API:", tokenInfo.address);

      // Улучшенный поиск логотипа токена
      let logoElement = null;


      // Способ 5: XPath для логотипа (обновленный)
      if (!logoElement) {
        const logoXPath = '/html/body/div[7]/div/div/div/div[2]/img';
        logoElement = document.evaluate(logoXPath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue;
        if (logoElement) {
          console.log("Логотип найден через XPath");
        }
      }
      
      // Способ 1: Поиск по более точным селекторам
      logoElement = document.querySelector('img[src*="external-res"], img[src*="webp"], img.object-cover');
      if (logoElement) {
        console.log("Логотип найден по точным селекторам");
      }
      
      // Способ 2: Поиск по img тегам с src, содержащим webp
      if (!logoElement) {
        const imgElements = document.querySelectorAll('img');
        for (let img of imgElements) {
          if (img.src && (img.src.includes('.webp') || img.src.includes('external-res'))) {
            logoElement = img;
            console.log("Логотип найден по webp/external-res");
            break;
          }
        }
      }
      
      // Способ 3: Поиск по img тегам с src, содержащим gmgn.ai
      if (!logoElement) {
        const imgElements = document.querySelectorAll('img');
        for (let img of imgElements) {
          if (img.src && img.src.includes('gmgn.ai')) {
            logoElement = img;
            console.log("Логотип найден по домену gmgn.ai");
            break;
          }
        }
      }
      
      // Способ 4: Поиск по размеру изображения (обычно логотипы токенов квадратные)
      if (!logoElement) {
        const imgElements = document.querySelectorAll('img');
        for (let img of imgElements) {
          if (img.width && img.height && Math.abs(img.width - img.height) < 10 && img.width > 20 && img.width < 100) {
            logoElement = img;
            console.log("Логотип найден по размеру");
            break;
          }
        }
      }
      
      // Способ 6: Поиск по alt тексту или классам
      if (!logoElement) {
        const imgElements = document.querySelectorAll('img');
        for (let img of imgElements) {
          if (img.alt && (img.alt.toLowerCase().includes('logo') || img.alt.toLowerCase().includes('token'))) {
            logoElement = img;
            console.log("Логотип найден по alt тексту");
            break;
          }
        }
      }

      if (logoElement && logoElement.src) {
        tokenInfo.logo = logoElement.src;
        console.log("Логотип найден:", tokenInfo.logo);
      } else {
        console.log("Логотип не найден");
      }

      console.log("Финальные данные токена:", tokenInfo);
      sendResponse({ success: true, data: tokenInfo });
      
    } catch (error) {
      console.error("Ошибка при парсинге токена:", error);
      sendResponse({ success: false, error: error.message });
    }
  }
});