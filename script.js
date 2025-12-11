// RUCKUS ICX Feature Matrix - Enhanced Search with Fuzzy Matching

document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const searchInput = document.getElementById('search-input');
    const searchHint = document.getElementById('search-hint');
    const categorySelect = document.getElementById('category-select');
    const modelList = document.getElementById('model-list');
    const modelSection = document.getElementById('model-section');
    const modelHeaders = document.getElementById('model-headers');
    const resultsGrid = document.getElementById('results-grid');
    const resultsTitle = document.getElementById('results-title');
    const resultsCount = document.getElementById('results-count');
    const noResults = document.getElementById('no-results');
    const modeButtons = document.querySelectorAll('.mode-btn');
    const viewButtons = document.querySelectorAll('.view-btn');
    const resultsArea = document.querySelector('.results-area');

    // State
    let currentMode = 'feature'; // 'feature' or 'model'
    let selectedModel = null;
    let currentCategory = '';
    let currentView = 'table';
    let searchTimeout = null;

    // Initialize
    init();

    function init() {
        populateCategories();
        populateModels();
        setupEventListeners();
        renderModelHeaders();
        showAllFeatures();
    }

    // Fuzzy Search Implementation
    function fuzzyMatch(text, query) {
        text = text.toLowerCase();
        query = query.toLowerCase();
        
        // Exact match gets highest score
        if (text.includes(query)) {
            return { match: true, score: 100, positions: findPositions(text, query) };
        }
        
        // Word-based matching
        const queryWords = query.split(/\s+/).filter(w => w.length > 0);
        const textWords = text.split(/\s+/);
        let matchedWords = 0;
        
        for (const qWord of queryWords) {
            for (const tWord of textWords) {
                if (tWord.includes(qWord) || qWord.includes(tWord)) {
                    matchedWords++;
                    break;
                }
            }
        }
        
        if (matchedWords === queryWords.length) {
            return { match: true, score: 80, positions: [] };
        }
        
        // Character sequence matching (fuzzy)
        let queryIndex = 0;
        let score = 0;
        const positions = [];
        
        for (let i = 0; i < text.length && queryIndex < query.length; i++) {
            if (text[i] === query[queryIndex]) {
                positions.push(i);
                score += 10;
                // Bonus for consecutive matches
                if (positions.length > 1 && positions[positions.length - 1] - positions[positions.length - 2] === 1) {
                    score += 5;
                }
                // Bonus for word boundary matches
                if (i === 0 || text[i - 1] === ' ' || text[i - 1] === '-' || text[i - 1] === '/') {
                    score += 10;
                }
                queryIndex++;
            }
        }
        
        // All query characters must be found
        if (queryIndex === query.length) {
            // Penalize for gaps
            const gapPenalty = (text.length - positions.length) * 0.5;
            score = Math.max(0, score - gapPenalty);
            return { match: true, score: Math.min(score, 70), positions };
        }
        
        // Partial word match as fallback
        for (const qWord of queryWords) {
            if (qWord.length >= 3) {
                for (const tWord of textWords) {
                    if (levenshteinDistance(tWord, qWord) <= Math.floor(qWord.length / 3)) {
                        return { match: true, score: 30, positions: [] };
                    }
                }
            }
        }
        
        return { match: false, score: 0, positions: [] };
    }

    function findPositions(text, query) {
        const positions = [];
        let start = text.toLowerCase().indexOf(query.toLowerCase());
        if (start !== -1) {
            for (let i = start; i < start + query.length; i++) {
                positions.push(i);
            }
        }
        return positions;
    }

    function levenshteinDistance(s1, s2) {
        const m = s1.length, n = s2.length;
        const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
        
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;
        
        for (let i = 1; i <= m; i++) {
            for (let j = 1; j <= n; j++) {
                if (s1[i-1].toLowerCase() === s2[j-1].toLowerCase()) {
                    dp[i][j] = dp[i-1][j-1];
                } else {
                    dp[i][j] = 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
                }
            }
        }
        return dp[m][n];
    }

    function highlightMatch(text, query) {
        if (!query) return escapeHtml(text);
        
        const lowerText = text.toLowerCase();
        const lowerQuery = query.toLowerCase();
        
        // Try exact substring match first
        const index = lowerText.indexOf(lowerQuery);
        if (index !== -1) {
            return escapeHtml(text.substring(0, index)) +
                   '<mark>' + escapeHtml(text.substring(index, index + query.length)) + '</mark>' +
                   escapeHtml(text.substring(index + query.length));
        }
        
        // Highlight individual matching words
        const queryWords = query.toLowerCase().split(/\s+/);
        let result = text;
        
        for (const word of queryWords) {
            if (word.length >= 2) {
                const regex = new RegExp(`(${escapeRegex(word)})`, 'gi');
                result = result.replace(regex, '<mark>$1</mark>');
            }
        }
        
        return result;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function escapeRegex(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // Populate Functions
    function populateCategories() {
        CATEGORIES.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat;
            option.textContent = cat;
            categorySelect.appendChild(option);
        });
    }

    function populateModels() {
        modelList.innerHTML = '';
        MODELS.forEach(model => {
            const item = document.createElement('div');
            item.className = 'model-item';
            item.dataset.model = model.id;
            item.innerHTML = `
                <span>${model.name}</span>
                ${model.eol ? '<span class="eol-tag">EOL</span>' : ''}
            `;
            item.addEventListener('click', () => selectModel(model.id));
            modelList.appendChild(item);
        });
    }

    function renderModelHeaders() {
        if (currentMode === 'model' && selectedModel) {
            const model = MODELS.find(m => m.id === selectedModel);
            modelHeaders.innerHTML = `
                <div class="model-header-cell">Feature</div>
                <div class="model-header-cell">
                    ${model.name}
                    ${model.eol ? '<span class="eol">EOL</span>' : ''}
                </div>
            `;
            resultsArea.classList.add('single-model-view');
        } else {
            modelHeaders.innerHTML = `
                <div class="model-header-cell">Feature</div>
                ${MODELS.map(m => `
                    <div class="model-header-cell">
                        ${m.name.replace('ICX ', '')}
                        ${m.eol ? '<span class="eol">EOL</span>' : ''}
                    </div>
                `).join('')}
            `;
            resultsArea.classList.remove('single-model-view');
        }
    }

    // Event Listeners
    function setupEventListeners() {
        // Mode switching
        modeButtons.forEach(btn => {
            btn.addEventListener('click', () => switchMode(btn.dataset.mode));
        });

        // Search input with debounce
        searchInput.addEventListener('input', () => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                performSearch(searchInput.value);
            }, 150);
        });

        searchInput.addEventListener('focus', () => {
            searchHint.style.opacity = '0';
        });

        searchInput.addEventListener('blur', () => {
            if (!searchInput.value) {
                searchHint.style.opacity = '0.7';
            }
        });

        // Category filter
        categorySelect.addEventListener('change', () => {
            currentCategory = categorySelect.value;
            performSearch(searchInput.value);
        });

        // View toggle
        viewButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                viewButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                currentView = btn.dataset.view;
                resultsGrid.classList.toggle('compact', currentView === 'compact');
            });
        });
    }

    function switchMode(mode) {
        currentMode = mode;
        modeButtons.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === mode);
        });

        if (mode === 'model') {
            modelSection.style.display = 'block';
            searchInput.placeholder = 'Filter features...';
            if (!selectedModel) {
                selectModel(MODELS[0].id);
            }
        } else {
            modelSection.style.display = 'none';
            selectedModel = null;
            searchInput.placeholder = 'Search features... (e.g., OSPF, authentication, multicast)';
            renderModelHeaders();
            performSearch(searchInput.value);
        }
    }

    function selectModel(modelId) {
        selectedModel = modelId;
        document.querySelectorAll('.model-item').forEach(item => {
            item.classList.toggle('active', item.dataset.model === modelId);
        });
        renderModelHeaders();
        performSearch(searchInput.value);
    }

    // Search & Render
    function performSearch(query) {
        query = query.trim();
        
        let features = FEATURES;
        
        // Filter by category
        if (currentCategory) {
            features = features.filter(f => f.category === currentCategory);
        }

        // Search/filter
        if (query) {
            features = features
                .map(f => {
                    const nameMatch = fuzzyMatch(f.feature, query);
                    const catMatch = fuzzyMatch(f.category, query);
                    const score = Math.max(nameMatch.score, catMatch.score * 0.5);
                    return { ...f, matchScore: score, matched: nameMatch.match || catMatch.match };
                })
                .filter(f => f.matched)
                .sort((a, b) => b.matchScore - a.matchScore);
        }

        renderResults(features, query);
    }

    function showAllFeatures() {
        performSearch('');
    }

    function renderResults(features, query) {
        if (features.length === 0) {
            resultsGrid.style.display = 'none';
            modelHeaders.style.display = 'none';
            noResults.classList.add('show');
            resultsTitle.textContent = 'No Results';
            resultsCount.textContent = '';
            return;
        }

        noResults.classList.remove('show');
        resultsGrid.style.display = 'block';
        modelHeaders.style.display = 'grid';

        // Update header
        if (currentMode === 'model' && selectedModel) {
            const model = MODELS.find(m => m.id === selectedModel);
            resultsTitle.textContent = model.name + ' Features';
            const supported = features.filter(f => f.models[selectedModel] !== 'No').length;
            resultsCount.textContent = `${supported} of ${features.length} supported`;
        } else if (query) {
            resultsTitle.textContent = `Results for "${query}"`;
            resultsCount.textContent = `${features.length} feature${features.length !== 1 ? 's' : ''} found`;
        } else {
            resultsTitle.textContent = currentCategory || 'All Features';
            resultsCount.textContent = `${features.length} features`;
        }

        // Render rows
        resultsGrid.innerHTML = '';
        
        // Limit for performance
        const displayFeatures = features.slice(0, 200);
        
        displayFeatures.forEach((feature, index) => {
            const row = document.createElement('div');
            row.className = 'feature-row';
            row.style.animationDelay = `${Math.min(index * 0.02, 0.3)}s`;

            if (currentMode === 'model' && selectedModel) {
                // Single model view
                const support = feature.models[selectedModel];
                const isSupported = support && support !== 'No';
                
                row.innerHTML = `
                    <div class="feature-cell">
                        <div class="feature-name">${highlightMatch(feature.feature, query)}</div>
                        <div class="feature-category">${feature.category}</div>
                    </div>
                    <div class="feature-cell">
                        <span class="support-badge ${isSupported ? 'yes' : 'no'}">
                            ${isSupported ? support : '—'}
                        </span>
                    </div>
                `;
            } else {
                // All models view
                const modelCells = MODELS.map(model => {
                    const support = feature.models[model.id];
                    const isSupported = support && support !== 'No';
                    return `
                        <div class="feature-cell">
                            <span class="support-badge ${isSupported ? 'yes' : 'no'}">
                                ${isSupported ? support : '—'}
                            </span>
                        </div>
                    `;
                }).join('');

                row.innerHTML = `
                    <div class="feature-cell">
                        <div class="feature-name">${highlightMatch(feature.feature, query)}</div>
                        <div class="feature-category">${feature.category}</div>
                    </div>
                    ${modelCells}
                `;
            }

            resultsGrid.appendChild(row);
        });

        // Show truncation notice if needed
        if (features.length > 200) {
            const notice = document.createElement('div');
            notice.style.cssText = 'padding: 1rem; text-align: center; color: var(--text-muted); font-size: 0.875rem;';
            notice.textContent = `Showing 200 of ${features.length} results. Refine your search to see more.`;
            resultsGrid.appendChild(notice);
        }
    }

    // Update stats
    document.getElementById('total-features').textContent = FEATURES.length;
});
