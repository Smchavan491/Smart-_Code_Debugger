const vscode = require('vscode');
const axios = require('axios');

function activate(context) {
    let disposable = vscode.commands.registerCommand('smartCodeDebugger.analyzeCode', async function () {
        
        // 1. Read active editor code
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showInformationMessage('No active editor found. Please open a file.');
            return;
        }

        const document = editor.document;
        const code = document.getText();
        const language = document.languageId;

        if (!code || code.trim().length === 0) {
            vscode.window.showInformationMessage('The current file is empty.');
            return;
        }

        vscode.window.showInformationMessage('Smart Code Debugger: Analyzing code using AI...');

        // 2. Send to backend API
        try {
            const response = await axios.post('http://localhost:5000/analyze', {
                code: code,
                language: language
            });

            const data = response.data;
            
            // 3. Display Result in Sidebar panel (Webview)
            showWebviewPanel(context, data);

        } catch (error) {
            console.error(error);
            const errStr = error.response?.data?.error || error.message;
            vscode.window.showErrorMessage(`Analysis failed: ${errStr}. Is backend running on port 5000?`);
        }
    });

    context.subscriptions.push(disposable);
}

function showWebviewPanel(context, data) {
    const panel = vscode.window.createWebviewPanel(
        'smartDebuggerResult', 
        'Smart Debugger Result', 
        vscode.ViewColumn.Beside, // Open beside current editor
        { enableScripts: true }
    );

    const scoreColor = parseInt(data.score) >= 8 ? '#2ea043' : parseInt(data.score) >= 5 ? '#d29922' : '#f85149';

    panel.webview.html = `
        <!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Smart Code Debugger Results</title>
            <style>
                body { 
                    font-family: var(--vscode-font-family); 
                    color: var(--vscode-editor-foreground);
                    padding: 20px;
                    background-color: var(--vscode-editor-background);
                    line-height: 1.6;
                }
                h1 { font-size: 20px; border-bottom: 1px solid var(--vscode-activityBar-border); padding-bottom: 10px; }
                h3 { color: var(--vscode-textPreformat-foreground); margin-top: 24px; margin-bottom: 8px; font-weight: 600; display:flex; align-items:center; gap: 8px;}
                .box {
                    background-color: var(--vscode-textBlockQuote-background);
                    border: 1px solid var(--vscode-widget-border);
                    border-left: 4px solid var(--vscode-button-background);
                    padding: 12px 16px;
                    border-radius: 4px;
                    white-space: pre-wrap;
                }
                .optimization-box { border-left-color: #d29922; }
                .complexity-box { border-left-color: #58a6ff; }
                .score-badge {
                    display: inline-block;
                    margin-top: 20px;
                    font-size: 14px;
                    font-weight: bold;
                    color: ${scoreColor};
                    border: 1px solid ${scoreColor};
                    padding: 4px 12px;
                    border-radius: 12px;
                }
            </style>
        </head>
        <body>
            <h1>✨ Smart Code Debugger</h1>
            
            <h3>🐞 Bugs</h3>
            <div class="box">${escapeHtml(data.bugs)}</div>

            <h3>📊 Complexity</h3>
            <div class="box complexity-box">${escapeHtml(data.complexity)}</div>

            <h3>⚡ Optimization</h3>
            <div class="box optimization-box">${escapeHtml(data.optimization)}</div>

            ${data.problematicLines && data.problematicLines.length > 0 ? `
            <h3>📍 Problematic Lines</h3>
            <div class="box" style="border-left-color: #f85149;">Lines: ${escapeHtml(data.problematicLines.join(', '))}</div>
            ` : ''}

            <div class="score-badge">Quality Score: ${escapeHtml(data.score.toString())}/10</div>
            
            <p style="margin-top: 24px; font-size: 12px; color: var(--vscode-descriptionForeground);">Powered by Gemini AI</p>

        </body>
        </html>
    `;
}

function escapeHtml(unsafe) {
    if (!unsafe) return "";
    return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
}
