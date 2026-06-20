import os
import time
import json
import hashlib
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

CACHE_FILE = "releases_cache.json"
CACHE_DURATION = 600  # 10 minutes in seconds

def fetch_releases():
    """
    Fetches the BigQuery release notes XML feed and parses it.
    Splits multi-part entries by <h3> headings so they can be filtered and interacted with individually.
    """
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    resp = requests.get(url, headers={"User-Agent": "BigQueryReleasePulse/1.0"}, timeout=15)
    resp.raise_for_status()
    
    root = ET.fromstring(resp.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    all_updates = []
    
    for entry in root.findall('atom:entry', ns):
        title = entry.find('atom:title', ns).text  # e.g., "June 17, 2026"
        updated = entry.find('atom:updated', ns).text  # e.g., "2026-06-17T00:00:00-07:00"
        iso_date = updated.split('T')[0] if updated else ""
        
        link_elem = entry.find('atom:link', ns)
        link = link_elem.attrib.get('href') if link_elem is not None else ""
        
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        
        # Split logic: group nodes that belong to each <h3> tag.
        # This allows users to tweet or reference specific features even when multiple
        # are published under the same calendar date.
        current_type = "General"
        current_nodes = []
        updates_in_entry = []
        
        for node in soup.contents:
            if node.name == 'h3':
                if current_nodes:
                    html_str = "".join(str(n) for n in current_nodes).strip()
                    if html_str:
                        updates_in_entry.append((current_type, html_str))
                current_type = node.get_text().strip()
                current_nodes = []
            else:
                current_nodes.append(node)
                
        if current_nodes:
            html_str = "".join(str(n) for n in current_nodes).strip()
            if html_str:
                updates_in_entry.append((current_type, html_str))
                
        # If no updates were parsed, let's treat the whole content as one item.
        if not updates_in_entry and content_html.strip():
            updates_in_entry.append(("General", content_html.strip()))
            
        for idx, (utype, uhtml) in enumerate(updates_in_entry):
            usoup = BeautifulSoup(uhtml, 'html.parser')
            # Extract clean plain text for search indexing and tweeting
            utext = ' '.join(usoup.get_text().split())
            
            # Generate a stable ID based on date, type and content text
            content_hash = hashlib.md5(f"{iso_date}_{utype}_{utext[:150]}".encode('utf-8')).hexdigest()[:12]
            unique_id = f"bq-{iso_date}-{content_hash}"
            
            all_updates.append({
                "id": unique_id,
                "date": title,
                "iso_date": iso_date,
                "type": utype,
                "html": uhtml,
                "text": utext,
                "link": link
            })
            
    return all_updates

def get_cached_releases(force_refresh=False):
    """
    Retrieves releases, using a local JSON cache to prevent excessive requests to GCP feeds.
    """
    now = time.time()
    
    if not force_refresh and os.path.exists(CACHE_FILE):
        file_time = os.path.getmtime(CACHE_FILE)
        if now - file_time < CACHE_DURATION:
            try:
                with open(CACHE_FILE, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    return data, True  # True means from cache
            except Exception:
                pass  # Fallback to fetching
                
    # Fetch fresh
    releases = fetch_releases()
    
    # Save cache
    try:
        with open(CACHE_FILE, 'w', encoding='utf-8') as f:
            json.dump(releases, f, ensure_ascii=False, indent=2)
    except Exception as e:
        app.logger.error(f"Failed to write cache: {e}")
        
    return releases, False

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    refresh_param = request.args.get('refresh', 'false').lower() == 'true'
    try:
        releases, from_cache = get_cached_releases(force_refresh=refresh_param)
        return jsonify({
            "status": "success",
            "count": len(releases),
            "from_cache": from_cache,
            "timestamp": time.time(),
            "releases": releases
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Bind to localhost
    app.run(debug=True, port=5001)
