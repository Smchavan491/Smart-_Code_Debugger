// content.js - Smart Code Debugger Universal UI & Extractor
const LOG_PREFIX = "[Smart Code Debugger]";

// ==========================================
// 1. UNIVERSAL CODE EXTRACTION
// ==========================================
function extractCode() {
  console.log(`${LOG_PREFIX} Attempting to extract code...`);
  let code = "";
  
  // Method A: Monaco Editor
  const viewLines = document.querySelectorAll('.view-line');
  if (viewLines && viewLines.length > 0) {
    let result = '';
    viewLines.forEach(line => result += line.textContent + '\n');
    code = result.trim();
    if (code.length > 10) return code;
  }

  // Method B: CodeMirror
  const cmLines = document.querySelectorAll('.CodeMirror-line');
  if (cmLines && cmLines.length > 0) {
    let result = '';
    cmLines.forEach(line => result += line.textContent + '\n');
    code = result.trim();
    if (code.length > 10) return code;
  }

  // Method C: High-Profile Textareas
  const specificTextareas = document.querySelectorAll('textarea#sourceCode, textarea.m-editor, textarea#custom_input');
  for (let ta of specificTextareas) {
    if (ta.value && ta.value.trim().length > 10) return ta.value.trim();
  }

  // Method D: Largest generic Textarea
  const allTextareas = Array.from(document.querySelectorAll('textarea'));
  allTextareas.sort((a, b) => b.value.length - a.value.length);
  if (allTextareas.length > 0 && allTextareas[0].value.length > 5) return allTextareas[0].value.trim();

  // Method E: <pre> tags
  const preTags = Array.from(document.querySelectorAll('pre'));
  preTags.sort((a, b) => b.textContent.length - a.textContent.length);
  if (preTags.length > 0 && preTags[0].textContent.length > 10) return preTags[0].textContent.trim();

  return "";
}

function detectLanguage() {
  // Try to find LeetCode's language selector text
  const leetCodeLang = document.querySelector('[id*="language-select"], [class*="language-select"]')?.textContent?.toLowerCase();
  if (leetCodeLang) {
    if (leetCodeLang.includes('python')) return 'python';
    if (leetCodeLang.includes('java')) return 'java';
    if (leetCodeLang.includes('c++') || leetCodeLang.includes('cpp')) return 'c++';
    if (leetCodeLang.includes('javascript') || leetCodeLang.includes('js')) return 'javascript';
    if (leetCodeLang.includes('typescript') || leetCodeLang.includes('ts')) return 'typescript';
  }

  // Try to find HackerRank's language selector
  const hrLang = document.querySelector('.current-language')?.textContent?.toLowerCase();
  if (hrLang) {
    if (hrLang.includes('python')) return 'python';
    if (hrLang.includes('java')) return 'java';
    if (hrLang.includes('cpp') || hrLang.includes('c++')) return 'c++';
  }

  // Fallback: Check page content keywords
  const html = document.body.innerHTML.toLowerCase();
  if (html.includes('python3') || (html.includes('def ') && html.includes(':'))) return 'python';
  if (html.includes('public class ') || html.includes('static void main')) return 'java';
  if (html.includes('using namespace std') || html.includes('#include <iostream>')) return 'c++';
  if (html.includes('function ') || html.includes('const ') || html.includes('let ')) return 'javascript';
  
  return 'javascript'; // Sensible default
}

// ==========================================
// 2. UI CREATION (FLOATING ICON & SIDE PANEL)
// ==========================================
let isAnalyzing = false;

function injectUI() {
  if (document.getElementById('scd-container')) return;

  const container = document.createElement('div');
  container.id = 'scd-container';
  
  // Floating Icon
  const icon = document.createElement('div');
  icon.className = 'scd-floating-icon';
  icon.innerHTML = `<span class="scd-icon-emoji">🤖</span><div class="scd-tooltip">Analyze Code</div>`;
  
  // Side Panel
  const panel = document.createElement('div');
  panel.className = 'scd-side-panel';
  panel.innerHTML = `
    <div class="scd-header">
      <div class="scd-header-text">
        <h2 class="scd-title">Smart Code Debugger</h2>
        <span class="scd-subtitle">AI Code Analysis</span>
      </div>
      <button class="scd-close-btn">&times;</button>
    </div>
    <div class="scd-body" id="scd-body">
      <!-- Content loads here -->
      <div style="color: #8b949e; text-align: center; margin-top: 40px;">
        Click the robot icon to analyze the code on this page.
      </div>
    </div>
  `;

  // Append elements
  container.appendChild(icon);
  container.appendChild(panel);
  document.body.appendChild(container);

  // Interaction Logic
  const closeBtn = panel.querySelector('.scd-close-btn');

  function openPanel() {
    panel.style.right = '0';
  }

  function closePanel() {
    panel.style.right = '-380px';
  }

  closeBtn.addEventListener('click', closePanel);

  icon.addEventListener('click', () => {
    openPanel();
    if (isAnalyzing) return; // Prevent spam clicks
    startAnalysis();
  });
}

function setPanelContent(html) {
  document.getElementById('scd-body').innerHTML = html;
}

// ==========================================
// 3. API FETCHING & STATE HANDLING
// ==========================================
function startAnalysis() {
  const code = extractCode();
  
  if (!code || code.length < 5) {
    setPanelContent(`
      <div class="scd-card scd-error-card">
        <p class="scd-card-text"><strong>No code detected.</strong><br/>Please click inside the editor or ensure code is visible on the page.</p>
      </div>
    `);
    return;
  }

  const language = detectLanguage();
  isAnalyzing = true;

  // Render Loader
  setPanelContent(`
    <div class="scd-loading-container">
      <div class="scd-spinner"></div>
      <p>Analyzing logic using AI...</p>
    </div>
  `);

  chrome.runtime.sendMessage({
    action: 'analyzeCode',
    payload: { code, language }
  }, (response) => {
    isAnalyzing = false;
    
    if (chrome.runtime.lastError || !response || !response.success) {
      const errStr = response && response.error ? response.error : 'API Connection Failed.';
      setPanelContent(`
        <div class="scd-card scd-error-card">
          <p class="scd-card-text"><strong>🚨 Error:</strong> ${errStr}</p>
        </div>
      `);
      return;
    }

    renderResults(response.data);
  });
}

function renderResults(data) {
  // Gracefully prioritize exactly the qualityScore field mapped centrally by our backend fix.
  const scoreVal = parseInt(data.qualityScore) || 0;
  const scoreColor = scoreVal >= 8 ? 'high' : scoreVal >= 5 ? 'medium' : 'low';

  const formatBulletPoints = (text) => {
    if (!text) return '';
    let cleanText = text.replace(/`/g, ''); // Simple cleanup
    if (cleanText.includes('- ')) {
       return cleanText.split('- ').filter(t => t.trim().length > 0).map(t => `• ${t.trim()}`).join('<br/><br/>');
    }
    return cleanText;
  };

  setPanelContent(`
    <div class="scd-section">
      <h3 class="scd-section-title">🐞 Bugs</h3>
      <div class="scd-card">
        <p class="scd-card-text">${data.bugs || 'No logical bugs found!'}</p>
      </div>
    </div>

    <div class="scd-section">
      <h3 class="scd-section-title">📊 Complexity</h3>
      <div class="scd-card" style="border-left: 4px solid #58a6ff;">
        <p class="scd-card-text scd-complexity-val">${data.complexity || 'O(1)'}</p>
      </div>
    </div>

    <div class="scd-section">
      <h3 class="scd-section-title">⚡ Optimization</h3>
      <div class="scd-card">
        <p class="scd-card-text">${formatBulletPoints(data.optimization) || 'Code is optimal.'}</p>
      </div>
    </div>

    ${data.problematicLines && data.problematicLines.length > 0 ? `
    <div class="scd-section">
      <h3 class="scd-section-title">📍 Problematic Lines</h3>
      <div class="scd-card" style="border-left: 4px solid #f85149;">
        <p class="scd-card-text">Lines: ${data.problematicLines.join(', ')}</p>
      </div>
    </div>
    ` : ''}

    <span class="scd-score-badge scd-score-${scoreColor}">Quality Score: ${scoreVal}/10</span>
  `);
}


// Initial Injection
setTimeout(injectUI, 1000);

// Dynamic Re-injection for SPAs
const observer = new MutationObserver(() => injectUI());
observer.observe(document.body, { childList: true, subtree: true });
