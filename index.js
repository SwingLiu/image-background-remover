export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    if (request.method === 'GET') {
      return new Response(getHtml(), {
        headers: { 'Content-Type': 'text/html', ...corsHeaders }
      });
    }

    if (request.method === 'POST') {
      try {
        const formData = await request.formData();
        const image = formData.get('image');
        
        if (!image) {
          return new Response(JSON.stringify({ error: 'No image provided' }), {
            status: 400,
            headers: { 'Content-Type': 'application/json', ...corsHeaders }
          });
        }

        const arrayBuffer = await image.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        const binary = Array.from(bytes).map(b => String.fromCharCode(b)).join('');
        const base64 = btoa(binary);
        
        const response = await fetch('https://api.remove.bg/v1.0/removebg', {
          method: 'POST',
          headers: {
            'X-Api-Key': env.REMOVE_BG_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            image_file_b64: base64,
            size: 'auto',
            format: 'png'
          })
        });

        if (!response.ok) {
          const error = await response.text();
          return new Response(JSON.stringify({ error: 'Remove.bg API error', details: error }), {
            status: 500,
            headers: { 'Content-Type': 'application/json', ...corsHeaders }
          });
        }

        const resultBlob = await response.blob();
        
        return new Response(resultBlob, {
          headers: {
            'Content-Type': 'image/png',
            'Content-Disposition': 'attachment; filename="removed-bg.png"',
            ...corsHeaders
          }
        });
      } catch (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 500,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        });
      }
    }

    return new Response('Method not allowed', { status: 405 });
  }
};

function getHtml() {
  return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>AI 背景去除</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .container {
      background: rgba(255,255,255,0.05);
      backdrop-filter: blur(20px);
      border-radius: 24px;
      padding: 40px;
      max-width: 500px;
      width: 100%;
      text-align: center;
    }
    h1 { color: #fff; font-size: 28px; margin-bottom: 8px; }
    .subtitle { color: #888; font-size: 14px; margin-bottom: 30px; }
    .upload-area {
      border: 2px dashed #444;
      border-radius: 16px;
      padding: 40px 20px;
      cursor: pointer;
      transition: all 0.3s;
      margin-bottom: 20px;
    }
    .upload-area:hover { border-color: #00d4ff; background: rgba(0,212,255,0.05); }
    .upload-area.dragover { border-color: #00d4ff; background: rgba(0,212,255,0.1); }
    .upload-icon { font-size: 48px; margin-bottom: 10px; }
    .upload-text { color: #888; }
    #fileInput { display: none; }
    .btn {
      background: linear-gradient(135deg, #00d4ff, #8b5cf6);
      border: none;
      padding: 14px 32px;
      font-size: 16px;
      font-weight: 600;
      color: #fff;
      border-radius: 50px;
      cursor: pointer;
      transition: transform 0.2s;
      width: 100%;
    }
    .btn:hover { transform: scale(1.02); }
    .btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .preview { margin-top: 20px; display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
    .preview img { max-width: 150px; max-height: 150px; border-radius: 12px; border: 2px solid #333; }
    .loading { color: #00d4ff; margin-top: 20px; }
    .result { margin-top: 20px; }
    .result img { max-width: 100%; border-radius: 12px; }
    .download-btn {
      display: inline-block;
      margin-top: 15px;
      background: #00d4ff;
      color: #000;
      padding: 12px 24px;
      border-radius: 50px;
      text-decoration: none;
      font-weight: 600;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>🖼️ AI 背景去除</h1>
    <p class="subtitle">上传图片，AI自动去除背景</p>
    
    <div class="upload-area" id="uploadArea">
      <div class="upload-icon">📁</div>
      <p class="upload-text">点击或拖拽上传图片</p>
    </div>
    <input type="file" id="fileInput" accept="image/*">
    
    <button class="btn" id="processBtn" disabled>开始处理</button>
    
    <div class="loading" id="loading" style="display:none">⏳ 处理中...</div>
    
    <div class="result" id="result"></div>
  </div>

  <script>
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const processBtn = document.getElementById('processBtn');
    const loading = document.getElementById('loading');
    const result = document.getElementById('result');
    let selectedFile = null;

    uploadArea.onclick = () => fileInput.click();
    
    uploadArea.ondragover = (e) => { e.preventDefault(); uploadArea.classList.add('dragover'); };
    uploadArea.ondragleave = () => uploadArea.classList.remove('dragover');
    uploadArea.ondrop = (e) => {
      e.preventDefault();
      uploadArea.classList.remove('dragover');
      if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    };
    
    fileInput.onchange = () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); };
    
    function handleFile(file) {
      selectedFile = file;
      processBtn.disabled = false;
      uploadArea.querySelector('.upload-text').textContent = file.name;
    }
    
    processBtn.onclick = async () => {
      if (!selectedFile) return;
      
      loading.style.display = 'block';
      processBtn.disabled = true;
      result.innerHTML = '';
      
      const formData = new FormData();
      formData.append('image', selectedFile);
      
      try {
        const response = await fetch('/', {
          method: 'POST',
          body: formData
        });
        
        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error || '处理失败');
        }
        
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        
        result.innerHTML = '<img src="' + url + '" alt="结果"><br><a href="' + url + '" download="removed-bg.png" class="download-btn">⬇️ 下载结果</a>';
      } catch (e) {
        result.innerHTML = '<p style="color:#ff6b6b">❌ ' + e.message + '</p>';
      }
      
      loading.style.display = 'none';
      processBtn.disabled = false;
    };
  </script>
</body>
</html>`;
}
