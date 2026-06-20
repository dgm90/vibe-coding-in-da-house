# BigQuery Release Pulse

BigQuery Release Pulse is a premium web dashboard built with **Python Flask** and plain **HTML5 / CSS3 / JavaScript (ES6)**. It fetches the official Google Cloud BigQuery release notes XML feed, splits consolidated entries into individual, filterable items, and features an interactive simulated Tweet Composer to share updates on X (Twitter).

---

## 🌟 Features

*   **Granular Update Splitting**: Splits multi-topic daily entries by their `<h3>` headings (Features, Announcements, Issues, Deprecations) so you can review and tweet about specific updates.
*   **Dual-State Caching Engine**: Stores parsed updates in a local JSON cache to prevent network delays and GCP RSS feed rate-limiting. Refreshes immediately when clicking **Sync Live Data**.
*   **Aesthetic UI**: A modern dark-tech appearance utilizing glassmorphism, glowing accents, background animations, and transitions.
*   **Interactive Tweet Composer**: A simulated composer modal with a character-remaining ring (similar to the X platform UI), quick-insert hashtags, clipboard coping, and Twitter Web Intent integration.
*   **Responsive Timeline**: Easily toggle between single-column Timeline view and multi-column Grid view. Fully optimized for desktop and mobile browsers.
*   **Filtered CSV Export**: Export currently active search results or category-filtered subsets directly to a formatted CSV file with dynamic query-based filenames.
*   **One-Click Clipboard Copies**: Individual copy-to-clipboard action triggers on every release card and within the Tweet Composer dialog.
*   **Theme Switcher Toggle**: A header control that swaps the page's color scheme from dark (default) to light mode, adapting container glass backgrounds, code tags, text, and glow opacities dynamically via root CSS variable overrides, and persisting user selections in `localStorage`.

---

## 📁 Repository Structure

*   [app.py](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/app.py) - Flask backend, XML Atom feed fetcher, BeautifulSoup parser, cache coordinator, and endpoints.
*   [requirements.txt](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/requirements.txt) - Python dependencies (Flask, requests, beautifulsoup4).
*   [templates/index.html](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/templates/index.html) - Structural semantic HTML template for search, filter chips, timeline, and share dialogs.
*   [static/css/style.css](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/static/css/style.css) - Responsive grid styles, frosted glassmorphism tokens, and glow animations.
*   [static/js/main.js](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/static/js/main.js) - Client-side state manager handling fuzzy keyword search, category filter updates, character limits, copy-to-clipboard actions, and modal states.

---

## 🚀 Getting Started

### Prerequisites
*   Python 3.9 or higher

### Installation

1.  **Clone or navigate to the repository directory:**
    ```bash
    cd /Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes
    ```

2.  **Create and activate the virtual environment:**
    ```bash
    python3 -m venv .venv
    source .venv/bin/activate
    ```

3.  **Install dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

---

## ⚙️ Running the Application

1.  **Launch the Flask development server:**
    ```bash
    python app.py
    ```

2.  **Access the dashboard:**
    Open your web browser and go to:
    **[http://127.0.0.1:5001](http://127.0.0.1:5001)**

---

## 🛠️ Customization and Technical Notes

### Caching Timeout
The XML feed cache duration is set in [app.py](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/app.py#L11):
```python
CACHE_DURATION = 600  # Duration in seconds (10 minutes)
```
You can increase or decrease this variable depending on your rate-limit preferences.

### Tweet Customization
The template format for prefilling tweets is located in [static/js/main.js](file:///Users/grigory.derzhavets/projects/agy-cli-projects/bq-releases-notes/static/js/main.js#L293) inside the `composeTweetText` function. You can modify the layout structure, default text headings, or URL attachments here.
