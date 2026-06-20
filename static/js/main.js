// State Management
let allReleases = [];
let filteredReleases = [];
let currentCategory = 'all';
let searchKeyword = '';
let currentView = 'timeline'; // 'timeline' or 'grid'

// Twitter Compose State
let selectedReleaseForTweet = null;
let selectedHashtags = new Set();
const MAX_TWEET_CHARS = 280;

// DOM Elements
const notesFeed = document.getElementById('notes-feed');
const feedLoading = document.getElementById('feed-loading');
const feedError = document.getElementById('feed-error');
const feedEmpty = document.getElementById('feed-empty');
const errorMessage = document.getElementById('error-message');
const errorRetryBtn = document.getElementById('error-retry-btn');
const refreshActionBtn = document.getElementById('refresh-action-btn');
const btnSpinner = document.getElementById('btn-spinner');
const exportCsvBtn = document.getElementById('export-csv-btn');
const notesCount = document.getElementById('notes-count');
const cacheIndicator = document.getElementById('cache-indicator');
const lastUpdatedTime = document.getElementById('last-updated-time');
const syncStatus = document.getElementById('sync-status');

const searchInput = document.getElementById('search-input');
const searchClearBtn = document.getElementById('search-clear-btn');
const categoriesContainer = document.getElementById('categories-container');
const currentFilterTitle = document.getElementById('current-filter-title');
const feedResultsSummary = document.getElementById('feed-results-summary');

const viewTimelineBtn = document.getElementById('view-timeline');
const viewGridBtn = document.getElementById('view-grid');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const modalCloseBtn = document.getElementById('modal-close-btn');
const tweetTextarea = document.getElementById('tweet-textarea');
const charProgressCircle = document.getElementById('char-progress-circle');
const charCountText = document.getElementById('char-count-text');
const composerCopyBtn = document.getElementById('composer-copy-btn');
const composerTweetBtn = document.getElementById('composer-tweet-btn');
const tagToggleBtns = document.querySelectorAll('.tag-toggle-btn');

// Theme Toggler Elements
const themeToggleBtn = document.getElementById('theme-toggle');
const themeIconSun = document.getElementById('theme-icon-sun');
const themeIconMoon = document.getElementById('theme-icon-moon');

// Toast Elements
const toastNotification = document.getElementById('toast-notification');
const toastMessage = document.getElementById('toast-message');

// Initialize Progress Ring constants
const circleRadius = 11;
const circleCircumference = 2 * Math.PI * circleRadius; // ~69.115
charProgressCircle.style.strokeDasharray = `${circleCircumference} ${circleCircumference}`;
charProgressCircle.style.strokeDashoffset = circleCircumference;

/* API Functions */
async function fetchReleases(forceRefresh = false) {
    showLoading();
    toggleRefreshState(true);
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP Error ${response.status}: Failed to fetch updates.`);
        }
        
        const data = await response.json();
        
        if (data.status === 'success') {
            allReleases = data.releases;
            updateMetadata(data);
            processReleases();
            showContent();
        } else {
            throw new Error(data.message || 'Unknown server error while loading updates.');
        }
    } catch (error) {
        showError(error.message);
    } finally {
        toggleRefreshState(false);
    }
}

function processReleases() {
    // Generate counts per category
    const counts = { all: allReleases.length };
    
    allReleases.forEach(release => {
        const cat = normalizeCategory(release.type);
        counts[cat] = (counts[cat] || 0) + 1;
    });
    
    renderCategoryChips(counts);
    applyFiltersAndSearch();
}

function normalizeCategory(type) {
    const t = type.toLowerCase().trim();
    if (t.includes('feature')) return 'feature';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('issue') || t.includes('bug')) return 'issue';
    if (t.includes('deprecation')) return 'deprecation';
    if (t.includes('change')) return 'changed';
    return 'general';
}

function getCategoryLabel(cat) {
    const labels = {
        all: 'All Updates',
        feature: 'Features',
        announcement: 'Announcements',
        issue: 'Issues',
        deprecation: 'Deprecations',
        changed: 'Changes',
        general: 'General'
    };
    return labels[cat] || cat;
}

/* UI Rendering Functions */
function renderCategoryChips(counts) {
    // Keep 'all' at the beginning
    const order = ['all', 'feature', 'announcement', 'issue', 'deprecation', 'changed', 'general'];
    
    // Check which categories actually have notes to build chip structure
    categoriesContainer.innerHTML = '';
    
    order.forEach(cat => {
        const count = counts[cat] || 0;
        if (count === 0 && cat !== 'all') return;
        
        const btn = document.createElement('button');
        btn.className = `filter-chip ${currentCategory === cat ? 'active' : ''}`;
        btn.setAttribute('data-category', cat);
        btn.id = `filter-${cat}`;
        
        btn.innerHTML = `
            <span class="chip-color chip-${cat}"></span>
            <span class="chip-label">${getCategoryLabel(cat)}</span>
            <span class="chip-badge">${count}</span>
        `;
        
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            currentCategory = cat;
            applyFiltersAndSearch();
        });
        
        categoriesContainer.appendChild(btn);
    });
}

function applyFiltersAndSearch() {
    filteredReleases = allReleases.filter(release => {
        // Category Filter
        const matchesCategory = currentCategory === 'all' || normalizeCategory(release.type) === currentCategory;
        
        // Search Filter
        const matchesSearch = !searchKeyword || 
            release.type.toLowerCase().includes(searchKeyword) || 
            release.date.toLowerCase().includes(searchKeyword) || 
            release.text.toLowerCase().includes(searchKeyword);
            
        return matchesCategory && matchesSearch;
    });
    
    renderFeed();
    updateFeedHeaderSummary();
}

function renderFeed() {
    notesFeed.innerHTML = '';
    
    if (filteredReleases.length === 0) {
        notesFeed.style.display = 'none';
        feedEmpty.style.display = 'flex';
        return;
    }
    
    feedEmpty.style.display = 'none';
    notesFeed.style.display = currentView === 'timeline' ? 'flex' : 'grid';
    
    filteredReleases.forEach((release, index) => {
        const cardWrapper = document.createElement('article');
        cardWrapper.className = 'release-card-wrapper';
        
        const catClass = normalizeCategory(release.type);
        
        // Custom animated card with fade delay
        cardWrapper.innerHTML = `
            <div class="timeline-dot"></div>
            <div class="release-card glass type-${catClass}" style="animation-delay: ${index * 50}ms">
                <header class="card-meta-row">
                    <span class="card-category-badge">${release.type}</span>
                    <time class="card-date" datetime="${release.iso_date}">
                        <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"></path>
                        </svg>
                        ${release.date}
                    </time>
                </header>
                <div class="card-body">
                    ${release.html}
                </div>
                <footer class="card-footer">
                    ${release.link ? `
                        <a href="${release.link}" target="_blank" rel="noopener noreferrer" class="btn-icon btn-doc-link" title="Open official release notes documentation page">
                            <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                <path stroke-linecap="round" stroke-linejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path>
                            </svg>
                            <span>Docs</span>
                        </a>
                    ` : ''}
                    <button class="btn-icon btn-copy-card" data-id="${release.id}" title="Copy description to clipboard">
                        <svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                            <path stroke-linecap="round" stroke-linejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3"></path>
                        </svg>
                        <span>Copy</span>
                    </button>
                    <button class="btn-icon btn-tweet-action" data-id="${release.id}" title="Select update and compose a Tweet">
                        <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                        </svg>
                        <span>Tweet</span>
                    </button>
                </footer>
            </div>
        `;
        
        // Event Listeners for Card buttons
        cardWrapper.querySelector('.btn-copy-card').addEventListener('click', () => {
            copyToClipboard(release.text, "Description copied!");
        });
        
        cardWrapper.querySelector('.btn-tweet-action').addEventListener('click', () => {
            openTweetModal(release);
        });
        
        notesFeed.appendChild(cardWrapper);
    });
}

function updateMetadata(data) {
    notesCount.textContent = data.count;
    
    // DataSource status
    if (data.from_cache) {
        cacheIndicator.textContent = "Cached";
        cacheIndicator.className = "status-value label-badge bg-purple";
    } else {
        cacheIndicator.textContent = "Live Feed";
        cacheIndicator.className = "status-value label-badge bg-blue";
    }
    
    // Last Synced Date string
    const d = new Date(data.timestamp * 1000);
    lastUpdatedTime.textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    
    syncStatus.textContent = "Connected";
    syncStatus.className = "status-value status-online";
}

function updateFeedHeaderSummary() {
    const label = getCategoryLabel(currentCategory);
    currentFilterTitle.textContent = `${label} Timeline`;
    
    let summaryText = "";
    if (searchKeyword) {
        summaryText = `Found ${filteredReleases.length} update(s) matching "${searchKeyword}" under ${label.toLowerCase()}.`;
    } else {
        summaryText = `Showing all ${filteredReleases.length} ${label.toLowerCase()} entries.`;
    }
    feedResultsSummary.textContent = summaryText;
}

/* Page State Handling */
function showLoading() {
    feedLoading.style.display = 'flex';
    notesFeed.style.display = 'none';
    feedError.style.display = 'none';
    feedEmpty.style.display = 'none';
}

function showContent() {
    feedLoading.style.display = 'none';
    feedError.style.display = 'none';
}

function showError(msg) {
    feedLoading.style.display = 'none';
    notesFeed.style.display = 'none';
    feedEmpty.style.display = 'none';
    feedError.style.display = 'flex';
    errorMessage.textContent = msg;
    
    syncStatus.textContent = "Failed";
    syncStatus.className = "status-value status-offline";
}

function toggleRefreshState(isLoading) {
    if (isLoading) {
        btnSpinner.style.display = 'inline-block';
        refreshActionBtn.disabled = true;
        refreshActionBtn.querySelector('.btn-text').textContent = "Syncing...";
    } else {
        btnSpinner.style.display = 'none';
        refreshActionBtn.disabled = false;
        refreshActionBtn.querySelector('.btn-text').textContent = "Sync Live Data";
    }
}

/* Twitter Compose Dialog / Modal Logic */
function openTweetModal(release) {
    selectedReleaseForTweet = release;
    selectedHashtags.clear();
    
    // Set default chip states
    tagToggleBtns.forEach(btn => {
        const tag = btn.getAttribute('data-tag');
        // Pre-select #BigQuery and #GCP
        if (tag === '#BigQuery' || tag === '#GCP') {
            btn.classList.add('selected');
            selectedHashtags.add(tag);
        } else {
            btn.classList.remove('selected');
        }
    });
    
    // Compose initial text
    composeTweetText();
    
    // Show Modal
    tweetModal.classList.add('active');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    tweetTextarea.focus();
}

function closeTweetModal() {
    tweetModal.classList.remove('active');
    document.body.style.overflow = ''; // Unlock scroll
    selectedReleaseForTweet = null;
}

function composeTweetText() {
    if (!selectedReleaseForTweet) return;
    
    const date = selectedReleaseForTweet.date;
    const type = selectedReleaseForTweet.type;
    const desc = selectedReleaseForTweet.text;
    const link = selectedReleaseForTweet.link || 'https://cloud.google.com/bigquery/docs/release-notes';
    
    // Structure:
    // 🚀 BigQuery [Type] Update ([Date])
    // [Description snippet]
    //
    // Docs: [link]
    // [hashtags]
    
    const prefix = `🚀 BigQuery ${type} Update (${date}):\n`;
    const middleLink = `\n\nRead details: ${link}\n`;
    const hashString = Array.from(selectedHashtags).join(' ');
    const hashtagsSuffix = hashString ? `\n${hashString}` : '';
    
    // How much space do we have for description?
    // Twitter web intent handles URLs nicely, but let's strictly calculate character count
    // for standard tweeting layout.
    const availableLength = MAX_TWEET_CHARS - prefix.length - middleLink.length - hashtagsSuffix.length;
    
    let trimmedDesc = desc;
    if (trimmedDesc.length > availableLength) {
        trimmedDesc = trimmedDesc.substring(0, availableLength - 4) + '...';
    }
    
    const tweetText = `${prefix}${trimmedDesc}${middleLink}${hashtagsSuffix}`;
    tweetTextarea.value = tweetText;
    updateCharProgress();
}

function updateCharProgress() {
    const textLen = tweetTextarea.value.length;
    const charsRemaining = MAX_TWEET_CHARS - textLen;
    
    // Update numerical representation
    charCountText.textContent = charsRemaining;
    
    // Format coloring warning/danger & handle button lock
    if (charsRemaining < 0) {
        charCountText.className = 'char-count-numeric danger';
        charProgressCircle.style.stroke = '#ef4444'; // Red
        composerTweetBtn.disabled = true;
        composerTweetBtn.style.opacity = '0.5';
        composerTweetBtn.style.cursor = 'not-allowed';
    } else if (charsRemaining <= 30) {
        charCountText.className = 'char-count-numeric warning';
        charProgressCircle.style.stroke = '#f59e0b'; // Amber
        composerTweetBtn.disabled = false;
        composerTweetBtn.style.opacity = '1';
        composerTweetBtn.style.cursor = 'pointer';
    } else {
        charCountText.className = 'char-count-numeric';
        charProgressCircle.style.stroke = '#1da1f2'; // Twitter Blue
        composerTweetBtn.disabled = false;
        composerTweetBtn.style.opacity = '1';
        composerTweetBtn.style.cursor = 'pointer';
    }
    
    // Circular Ring offset calculation
    const percentage = Math.min((textLen / MAX_TWEET_CHARS) * 100, 100);
    const offset = circleCircumference - (percentage / 100) * circleCircumference;
    charProgressCircle.style.strokeDashoffset = offset;
}

/* Helpers & Utilities */
function copyToClipboard(text, successMessage) {
    navigator.clipboard.writeText(text).then(() => {
        showToast(successMessage);
    }).catch(err => {
        console.error("Clipboard copy failed: ", err);
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        document.body.appendChild(textarea);
        textarea.select();
        try {
            document.execCommand('copy');
            showToast(successMessage);
        } catch (copyErr) {
            showToast("Failed to copy text.");
        }
        document.body.removeChild(textarea);
    });
}

function showToast(message) {
    toastMessage.textContent = message;
    toastNotification.classList.add('active');
    
    // Hide toast after 3 seconds
    setTimeout(() => {
        toastNotification.classList.remove('active');
    }, 3000);
}

/* Export to CSV Utility */
function exportToCsv() {
    if (filteredReleases.length === 0) {
        showToast("No release notes to export.");
        return;
    }
    
    // CSV Header row
    const headers = ["ID", "Date", "ISO Date", "Type", "Text Content", "Documentation Link"];
    
    // CSV Escaping function
    const escapeCsvValue = (val) => {
        if (val === null || val === undefined) return '';
        let str = String(val);
        // Replace single double quotes with double double quotes
        str = str.replace(/"/g, '""');
        // Wrap in quotes if it contains commas, quotes, or newlines
        if (str.includes(',') || str.includes('\n') || str.includes('\r') || str.includes('"')) {
            return `"${str}"`;
        }
        return str;
    };
    
    // Combine headers and rows
    let csvLines = [headers.map(escapeCsvValue).join(',')];
    
    filteredReleases.forEach(r => {
        const row = [
            r.id,
            r.date,
            r.iso_date,
            r.type,
            r.text,
            r.link || ''
        ];
        csvLines.push(row.map(escapeCsvValue).join(','));
    });
    
    const csvContent = csvLines.join('\n');
    
    // Create download trigger
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    
    // Generate descriptive filename based on active filters
    let filename = "bigquery_release_notes";
    if (currentCategory !== 'all') {
        filename += `_category_${currentCategory}`;
    }
    if (searchKeyword) {
        filename += `_search_${searchKeyword.replace(/[^a-z0-9]/gi, '_')}`;
    }
    // Append timestamp
    const dateStr = new Date().toISOString().slice(0, 10);
    filename += `_${dateStr}.csv`;
    
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showToast("CSV exported successfully!");
}

/* Event Listeners */
document.addEventListener('DOMContentLoaded', () => {
    // Check local storage for theme preference
    const activeTheme = localStorage.getItem('theme') || 'dark';
    if (activeTheme === 'light') {
        document.documentElement.classList.add('light-theme');
        themeIconSun.style.display = 'none';
        themeIconMoon.style.display = 'block';
    } else {
        document.documentElement.classList.remove('light-theme');
        themeIconSun.style.display = 'block';
        themeIconMoon.style.display = 'none';
    }

    // Load initial feed
    fetchReleases();
    
    // Refresh buttons
    refreshActionBtn.addEventListener('click', () => fetchReleases(true));
    errorRetryBtn.addEventListener('click', () => fetchReleases(true));
    
    // Export CSV button
    exportCsvBtn.addEventListener('click', exportToCsv);
    
    // Theme toggle switcher
    themeToggleBtn.addEventListener('click', () => {
        document.documentElement.classList.toggle('light-theme');
        const isLight = document.documentElement.classList.contains('light-theme');
        localStorage.setItem('theme', isLight ? 'light' : 'dark');
        
        if (isLight) {
            themeIconSun.style.display = 'none';
            themeIconMoon.style.display = 'block';
            showToast("Switched to Light Mode");
        } else {
            themeIconSun.style.display = 'block';
            themeIconMoon.style.display = 'none';
            showToast("Switched to Dark Mode");
        }
    });
    
    // Layout toggles
    viewTimelineBtn.addEventListener('click', () => {
        viewGridBtn.classList.remove('active');
        viewTimelineBtn.classList.add('active');
        notesFeed.className = 'notes-feed timeline-layout';
        currentView = 'timeline';
        renderFeed();
    });
    
    viewGridBtn.addEventListener('click', () => {
        viewTimelineBtn.classList.remove('active');
        viewGridBtn.classList.add('active');
        notesFeed.className = 'notes-feed grid-layout';
        currentView = 'grid';
        renderFeed();
    });
    
    // Live Search
    searchInput.addEventListener('input', (e) => {
        searchKeyword = e.target.value.toLowerCase().trim();
        
        if (searchKeyword) {
            searchClearBtn.style.display = 'block';
        } else {
            searchClearBtn.style.display = 'none';
        }
        
        applyFiltersAndSearch();
    });
    
    searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchKeyword = '';
        searchClearBtn.style.display = 'none';
        searchInput.focus();
        applyFiltersAndSearch();
    });
    
    // Modal controls
    modalCloseBtn.addEventListener('click', closeTweetModal);
    
    // Close modal on background click
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });
    
    // Esc key close
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeTweetModal();
        }
    });
    
    // Listen to editor keypresses
    tweetTextarea.addEventListener('input', updateCharProgress);
    
    // Toggle hashtags in composer
    tagToggleBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tag = btn.getAttribute('data-tag');
            if (selectedHashtags.has(tag)) {
                selectedHashtags.delete(tag);
                btn.classList.remove('selected');
            } else {
                selectedHashtags.add(tag);
                btn.classList.add('selected');
            }
            composeTweetText();
        });
    });
    
    // Copy composed tweet text
    composerCopyBtn.addEventListener('click', () => {
        copyToClipboard(tweetTextarea.value, "Tweet text copied!");
    });
    
    // Post tweet on X via web intent
    composerTweetBtn.addEventListener('click', () => {
        const text = tweetTextarea.value;
        const webIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(webIntentUrl, '_blank', 'width=550,height=420,referrerpolicy=no-referrer');
        closeTweetModal();
    });
});
