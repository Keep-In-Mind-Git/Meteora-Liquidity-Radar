document.addEventListener('DOMContentLoaded', () => {
    console.log("DOM загружен, инициализирую sidebar...");
    
    // Получаем кнопку Refresh один раз, когда DOM загружен
    const refreshButton = document.querySelector('.refresh-button');
    console.log("Кнопка Refresh найдена:", refreshButton);

    // Функция для запроса данных о пулах ликвидности через API Meteora
    async function fetchLiquidityPools(tokenAddress) {
        console.log("Запрашиваю данные о пулах ликвидности для токена:", tokenAddress);
        
        try {
            const response = await fetch(`https://dlmm-api.meteora.ag/pair/all_by_groups?include_pool_token_pairs=${tokenAddress}`, {
                method: 'GET',
                headers: {
                    'accept': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log("Данные о пулах получены:", data);
            
            // Фильтруем только пулы с парой токен-SOL
            const solanaPools = filterSolanaPools(data.groups, tokenAddress);
            console.log("Отфильтрованные пулы SOL:", solanaPools);
            
            return solanaPools;
        } catch (error) {
            console.error("Ошибка при запросе к API Meteora:", error);
            return [];
        }
    }

    // Функция для получения цен токенов через Jupiter API
    async function fetchTokenPrices(tokenAddress) {
        console.log("Запрашиваю цены токенов:", tokenAddress);
        
        try {
            // SOL адрес
            const SOL_ADDRESS = "So11111111111111111111111111111111111111112";
            
            // Формируем запрос для получения цен SOL и токена
            const ids = `${SOL_ADDRESS}%2C${tokenAddress}`;
            const response = await fetch(`https://lite-api.jup.ag/price/v3?ids=${ids}`, {
                method: 'GET',
                headers: {
                    'Accept': 'application/json'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            console.log("Цены токенов получены:", data);
            
            return {
                solPrice: data[SOL_ADDRESS]?.usdPrice || 0,
                tokenPrice: data[tokenAddress]?.usdPrice || 0
            };
        } catch (error) {
            console.error("Ошибка при запросе цен токенов:", error);
            return {
                solPrice: 0,
                tokenPrice: 0
            };
        }
    }

    // Функция для фильтрации пулов с парой токен-SOL
    function filterSolanaPools(groups, tokenAddress) {
        const solanaPools = [];
        
        // Адрес SOL токена
        const SOL_ADDRESS = "So11111111111111111111111111111111111111112";
        
        groups.forEach(group => {
            group.pairs.forEach(pair => {
                // Проверяем, что один из токенов - это наш токен, а другой - SOL
                if ((pair.mint_x === tokenAddress && pair.mint_y === SOL_ADDRESS) ||
                    (pair.mint_y === tokenAddress && pair.mint_x === SOL_ADDRESS)) {
                    solanaPools.push({
                        ...pair,
                        groupName: group.name
                    });
                }
            });
        });
        
        return solanaPools;
    }

    // Функция для обновления интерфейса с данными о пулах
    function updatePoolsDisplay(pools, prices) {
        const poolsSection = document.querySelector('.pools-section');
        
        if (pools.length === 0) {
            poolsSection.innerHTML = '<div class="pool-card"><div class="pool-header">Нет пулов SOL</div></div>';
            return;
        }
        
        // Сортировка по TVL (liquidity) по убыванию
        pools.sort((a, b) => parseFloat(b.liquidity || 0) - parseFloat(a.liquidity || 0));
        
        // Очищаем существующие пулы
        poolsSection.innerHTML = '';
        
        // Создаем карточки для каждого пула
        pools.forEach((pool, index) => {
            const poolCard = createPoolCard(pool, index, prices);
            poolsSection.appendChild(poolCard);
        });
    }

    // Функция для создания карточки пула
    function createPoolCard(pool, index, prices) {
        const card = document.createElement('div');
        card.className = 'pool-card';
        
        // Форматируем данные с округлением
        const liquidity = formatNumber(parseFloat(pool.liquidity || 0));
        const volume24h = formatNumber(parseFloat(pool.trade_volume_24h || 0));
        const binStep = pool.bin_step || 0;
        const baseFee = parseFloat(pool.base_fee_percentage || 0);
        
        // Получаем данные о резервах и определяем SOL
        const SOL_ADDRESS = "So11111111111111111111111111111111111111112";
        let solAmount = 0;
        let tokenAmount = 0;
        
        if (pool.mint_x === SOL_ADDRESS) {
            solAmount = parseFloat(pool.reserve_x_amount || 0) / 1000000000; // Делим на 1 миллиард для SOL
            tokenAmount = parseFloat(pool.reserve_y_amount || 0) / 1000000; // Делим на 1 миллион для токена
        } else if (pool.mint_y === SOL_ADDRESS) {
            solAmount = parseFloat(pool.reserve_y_amount || 0) / 1000000000; // Делим на 1 миллиард для SOL
            tokenAmount = parseFloat(pool.reserve_x_amount || 0) / 1000000; // Делим на 1 миллион для токена
        }
        
        // Конвертируем в доллары
        const solPrice = prices?.solPrice || 0;
        const tokenPrice = prices?.tokenPrice || 0;
        
        const solAmountUSD = solAmount * solPrice;
        const tokenAmountUSD = tokenAmount * tokenPrice;
        
        // Форматируем количество токенов в долларах
        const formattedSolAmount = formatUSD(solAmountUSD);
        const formattedTokenAmount = formatUSD(tokenAmountUSD);
        
        // Форматируем TVL (Total Value Locked)
        const tvl = formatUSD(parseFloat(pool.liquidity || 0));
        
        // Создаем ссылку на пул
        const poolUrl = `https://www.meteora.ag/dlmm/${pool.address}`;
        
        card.innerHTML = `
            <div class="pool-header">
                <div class="pool-header-info">
                    <span class="pool-address" data-address="${pool.address}" title="Кликните для копирования">${pool.address.substring(0, 8)}...</span>
                    <span class="pool-tvl">TVL: ${tvl}</span>
                </div>
            </div>
            <div class="pool-details">
                <div class="tokens-info">
                    <div class="token-pair">
                        <div class="token-logo-placeholder sol-icon"></div>
                        <span class="token-price">${formattedSolAmount}</span>
                    </div>
                    <div class="token-separator">/</div>
                    <div class="token-pair">
                        <div class="token-logo-placeholder token-icon"></div>
                        <span class="token-price">${formattedTokenAmount}</span>
                    </div>
                </div>
                <div class="pool-meta">
                    <span>Bin Step: <span class="meta-value">${binStep}</span></span>
                    <span>Base Fee: <span class="meta-value">${baseFee}%</span></span>
                </div>
                
                <div class="fee-ratio-section">
                    <div class="fee-ratio-header">
                        <span>Fee/TVL Ratio</span>
                    </div>
                    <div class="fee-ratio-list">
                        <div class="fee-ratio-item">
                            <span class="ratio-label">24H</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.hour_24)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.hour_24, 24)}/H</span>
                            <span class="ratio-change ratio-base">(base)</span>
                        </div>
                        <div class="fee-ratio-item">
                            <span class="ratio-label">12H</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.hour_12)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.hour_12, 12)}/H</span>
                            <span class="ratio-change ratio-negative">(${calculatePercentageChange(pool.fee_tvl_ratio?.hour_12, pool.fee_tvl_ratio?.hour_24, 12, 24)})</span>
                        </div>
                        <div class="fee-ratio-item">
                            <span class="ratio-label">4H</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.hour_4)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.hour_4, 4)}/H</span>
                            <span class="ratio-change ratio-negative">(${calculatePercentageChange(pool.fee_tvl_ratio?.hour_4, pool.fee_tvl_ratio?.hour_12, 4, 12)})</span>
                        </div>
                        <div class="fee-ratio-item">
                            <span class="ratio-label">2H</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.hour_2)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.hour_2, 2)}/H</span>
                            <span class="ratio-change ratio-negative">(${calculatePercentageChange(pool.fee_tvl_ratio?.hour_2, pool.fee_tvl_ratio?.hour_4, 2, 4)})</span>
                        </div>
                        <div class="fee-ratio-item">
                            <span class="ratio-label">1H</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.hour_1)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.hour_1, 1)}/H</span>
                            <span class="ratio-change ratio-negative">(${calculatePercentageChange(pool.fee_tvl_ratio?.hour_1, pool.fee_tvl_ratio?.hour_2, 1, 2)})</span>
                        </div>
                        <div class="fee-ratio-item">
                            <span class="ratio-label">30M</span>
                            <span class="ratio-value">${formatFeeRatio(pool.fee_tvl_ratio?.min_30)}</span>
                            <span class="ratio-per-hour">${formatPerHour(pool.fee_tvl_ratio?.min_30, 0.5)}/H</span>
                            <span class="ratio-change ratio-positive">(${calculatePercentageChange(pool.fee_tvl_ratio?.min_30, pool.fee_tvl_ratio?.hour_1, 0.5, 1)})</span>
                        </div>
                    </div>
                </div>
            </div>
            <div class="pool-footer">
                <a href="${poolUrl}" target="_blank" class="pool-link-button">Перейти к пулу</a>
            </div>
        `;
        
        // Добавляем обработчик для копирования адреса
        const addressElement = card.querySelector('.pool-address');
        addressElement.addEventListener('click', function() {
            const address = this.getAttribute('data-address');
            navigator.clipboard.writeText(address).then(() => {
                showNotification('Адрес скопирован!');
            });
        });
        
        return card;
    }

    // Функция для показа уведомления
    function showNotification(message) {
        const notification = document.createElement('div');
        notification.className = 'notification';
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 2000);
    }

    // Функция для форматирования чисел
    function formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        } else {
            return num.toFixed(2);
        }
    }

    // Функция для форматирования долларов
    function formatUSD(amount) {
        if (amount >= 1000000) {
            return '$' + (amount / 1000000).toFixed(1) + 'M';
        } else if (amount >= 1000) {
            return '$' + (amount / 1000).toFixed(1) + 'K';
        } else {
            return '$' + amount.toFixed(2);
        }
    }

    // Функция для форматирования количества токенов
    function formatTokenAmount(amount) {
        if (amount >= 1000000) {
            return (amount / 1000000).toFixed(2) + 'M';
        } else if (amount >= 1000) {
            return (amount / 1000).toFixed(2) + 'K';
        } else {
            return amount.toFixed(2);
        }
    }

    // Функция для форматирования Fee/TVL Ratio (с ограничением >1000)
    function formatFeeRatio(ratio) {
        if (!ratio) return '0.0%';
        const percentage = ratio; // НЕ умножаем на 100
        if (percentage > 1000) {
            return '>1000%';
        } else {
            return percentage.toFixed(1) + '%';
        }
    }

    // Функция для форматирования per hour (с ограничением >1000)
    function formatPerHour(ratio, hours) {
        if (!ratio) return '0.0%';
        const percentage = ratio / hours; // НЕ умножаем на 100
        if (percentage > 1000) {
            return '>1000%';
        } else {
            return percentage.toFixed(1) + '%';
        }
    }

    // Функция для расчета процентного изменения (с ограничением >1000)
    function calculatePercentageChange(current, base, currentHours, baseHours) {
        if (!current || !base) return '0%';
        
        // Рассчитываем per hour значения
        const currentPerHour = current / currentHours;
        const basePerHour = base / baseHours;
        
        // Рассчитываем процентное изменение
        const change = ((currentPerHour / basePerHour) - 1) * 100;
        
        if (change > 1000) {
            return '>1000%';
        } else if (change < -1000) {
            return '<-1000%';
        } else if (change > 0) {
            return `+${change.toFixed(1)}%`;
        } else {
            return `${change.toFixed(1)}%`;
        }
    }

    // Функция для обновления интерфейса
    async function updateTokenInfo(tokenData) {
        console.log("Обновляем информацию о токене:", tokenData);
        
        if (tokenData && tokenData.success) {
            const data = tokenData.data;
            
            // Обновляем информацию о токене
            const tokenNameElement = document.querySelector('.token-name');
            const tokenAddrElement = document.querySelector('.token-addr');
            const logoElement = document.querySelector('.logo-placeholder');
            
            if (tokenNameElement) {
                tokenNameElement.textContent = data.name || 'Неизвестный токен';
            }
            
            if (tokenAddrElement) {
                tokenAddrElement.textContent = data.address || 'Адрес не найден';
                // Добавляем обработчик для копирования адреса токена
                tokenAddrElement.onclick = function() {
                    const address = data.address;
                    if (address) {
                        navigator.clipboard.writeText(address).then(() => {
                            showNotification('Адрес токена скопирован!');
                        });
                    }
                };
            }
            
            if (logoElement && data.logo) {
                logoElement.style.backgroundImage = `url(${data.logo})`;
                logoElement.style.backgroundSize = 'cover';
                logoElement.style.backgroundPosition = 'center';
            }
            
            // Получаем цены токенов
            const prices = await fetchTokenPrices(data.address);
            console.log("Получены цены токенов:", prices);
            
            // Загружаем пулы ликвидности с ценами
            const pools = await fetchLiquidityPools(data.address);
            updatePoolsDisplay(pools, prices);
            
        } else {
            console.log("Ошибка при получении данных токена:", tokenData);
            
            // Очищаем информацию о токене
            const tokenNameElement = document.querySelector('.token-name');
            const tokenAddrElement = document.querySelector('.token-addr');
            const logoElement = document.querySelector('.logo-placeholder');
            
            if (tokenNameElement) {
                tokenNameElement.textContent = 'Токен не найден';
            }
            
            if (tokenAddrElement) {
                tokenAddrElement.textContent = 'Адрес не найден';
                tokenAddrElement.onclick = null; // Убираем обработчик
            }
            
            if (logoElement) {
                logoElement.style.backgroundImage = 'none';
            }
            
            // Очищаем пулы
            updatePoolsDisplay([]);
        }
    }
    
    // Функция для запроса данных
    function fetchTokenData() {
        console.log("Запрашиваю данные токена...");
        chrome.runtime.sendMessage({ action: "request_token_info" }, (response) => {
            console.log("Получен ответ:", response);
            if (response && response.success) {
                updateTokenInfo(response); // Передаем весь response
            } else {
                console.log("Ошибка при получении данных токена");
                updateTokenInfo(null);
            }
        });
    }

    // Запрашиваем данные сразу после загрузки сайдбара
    fetchTokenData();

    // Слушаем клик на адрес токена для копирования
    document.querySelector('.token-addr').addEventListener('click', (e) => {
        const fullAddr = e.target.dataset.fullAddr;
        if (fullAddr) {
            navigator.clipboard.writeText(fullAddr).then(() => {
                alert('Адрес скопирован!');
            });
        }
    });

    // Добавляем слушатель клика на кнопку Refresh
    if (refreshButton) {
        console.log("Кнопка Refresh найдена, привязываю обработчик.");
        refreshButton.addEventListener('click', () => {
            console.log("Кнопка Refresh нажата!");
            fetchTokenData();
        });
    } else {
        console.error("Кнопка Refresh не найдена!");
    }
    
    // Дополнительная проверка - ищем кнопку через секунду после загрузки
    setTimeout(() => {
        const refreshButtonDelayed = document.querySelector('.refresh-button');
        console.log("Проверка кнопки Refresh через секунду:", refreshButtonDelayed);
        if (refreshButtonDelayed && !refreshButtonDelayed.onclick) {
            console.log("Привязываю обработчик к кнопке Refresh (отложенная привязка)");
            refreshButtonDelayed.addEventListener('click', () => {
                console.log("Кнопка Refresh нажата (отложенная привязка)!");
                fetchTokenData();
            });
        }
    }, 1000);
    
    // Резервный обработчик - слушаем клики на всем документе
    document.addEventListener('click', (event) => {
        if (event.target.classList.contains('refresh-button')) {
            console.log("Кнопка Refresh нажата (через делегирование событий)!");
            fetchTokenData();
        }
    });
});

    // --- Переключение вкладок ---
    document.addEventListener('DOMContentLoaded', () => {
        const tabPools = document.getElementById('tab-pools');
        const tabAbout = document.getElementById('tab-about');
        const contentPools = document.getElementById('tab-content-pools');
        const contentAbout = document.getElementById('tab-content-about');
        if (tabPools && tabAbout && contentPools && contentAbout) {
            tabPools.onclick = () => {
                tabPools.classList.add('active');
                tabAbout.classList.remove('active');
                contentPools.style.display = '';
                contentAbout.style.display = 'none';
            };
            tabAbout.onclick = () => {
                tabAbout.classList.add('active');
                tabPools.classList.remove('active');
                contentAbout.style.display = '';
                contentPools.style.display = 'none';
            };
        }
    });

    // --- Модальное окно обратной связи ---
    document.addEventListener('DOMContentLoaded', () => {
        const feedbackBtn = document.getElementById('feedbackBtn');
        const feedbackModal = document.getElementById('feedback-modal');
        const closeFeedbackModal = document.getElementById('closeFeedbackModal');
        if (feedbackBtn && feedbackModal && closeFeedbackModal) {
            feedbackBtn.onclick = () => {
                feedbackModal.style.display = 'flex';
            };
            closeFeedbackModal.onclick = () => {
                feedbackModal.style.display = 'none';
            };
            feedbackModal.onclick = (e) => {
                if (e.target === feedbackModal) feedbackModal.style.display = 'none';
            };
        }
    });