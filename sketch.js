let capture;
let facemesh;
let predictions = [];
let stars = []; // 儲存星星資料
const rightEyeInner = [246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7, 33];
const rightEyeOuter = [247, 30, 29, 28, 27, 26, 25, 110, 24, 23, 22, 21, 162, 127, 226];
const leftEyeInner = [466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249, 263];
const leftEyeOuter = [467, 260, 259, 258, 257, 256, 255, 339, 254, 253, 252, 251, 389, 356, 446];
const faceSilhouette = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

function setup() {
  // 建立全螢幕畫布
  createCanvas(windowWidth, windowHeight);
  
  // 指定開啟前置鏡頭 (facingMode: 'user')
  let constraints = {
    video: {
      facingMode: 'user'
    },
    audio: false
  };
  
  // 1. 初始化攝影機
  capture = createCapture(constraints);
  // 設定建議解析度，幫助行動裝置更好處理
  capture.size(640, 480);
  capture.hide();
  
  // 關鍵相容性修補：確保在各種裝置上能順利啟動
  const videoElt = capture.elt; // 取得底層的 HTML 影片元素
  videoElt.setAttribute('playsinline', ''); 
  videoElt.setAttribute('autoplay', '');
  videoElt.muted = true;
  // 部分瀏覽器需要明確呼叫 play()
  videoElt.play().catch(e => console.log("自動播放受限，等待互動"));
  
  // 為了防止 ml5 報錯導致畫面卡死，我們在這裡印出版本確認 (保留原有的ml5版本檢查)
  if (typeof ml5 !== 'undefined') {
    console.log('ml5 已成功載入，版本：' + ml5.version);
  } else {
    console.error('ml5 尚未載入，請檢查網路或 HTML 標籤');
  }

  // 初始化 FaceMesh 模型
  // 2. 初始化 FaceMesh (加上錯誤檢查，避免崩潰)
  try {
    const options = { maxFaces: 1, detectionConfidence: 0.7 }; // 保留原有的FaceMesh選項
    facemesh = ml5.facemesh(capture, modelReady);
    
    // 當偵測到臉部資料時，存入 predictions 變數
    facemesh.on('predict', results => {
      predictions = results;
    });
  } catch (e) {
    console.error("AI 模組載入失敗，但攝影機仍會嘗試執行:", e);
  }

  // 預先產生背景星星
  for (let i = 0; i < 200; i++) {
    stars.push({
      x: random(-width, width * 2),
      y: random(-height, height * 2),
      size: random(1, 4),
      brightness: random(150, 255)
    });
  }
}

function modelReady() {
  console.log("臉部偵測模型已準備就緒！");
}

function draw() {
  // 外太空背景（黑色）
  background(0); 
  
  // 檢查攝影機是否已準備好
  // 使用您提供的 loadedmetadata 檢查攝影機狀態
  if (!capture.loadedmetadata || capture.width === 0) {
    background('#e7c6ff'); // 等待時顯示您要求的粉紫色背景
    fill(0);
    textAlign(CENTER, CENTER);
    textSize(20);
    text("正在等待攝影機訊號...", width / 2, height / 2);
    return;
  }

  // 使用影片元素的原生解析度來進行座標對應，這比 capture.width 更穩定
  let curVW = capture.elt.videoWidth || capture.width;
  let curVH = capture.elt.videoHeight || capture.height;

  // 計算等比例填滿螢幕的尺寸 (Center Crop 邏輯)
  let scaleFactor = max(width / curVW, height / curVH);
  
  // 根據新要求，影片佔畫面一半並置中
  let videoW = width * 0.5;
  let videoH = height * 0.5;
  let x = (width - videoW) / 2;
  let y = (height - videoH) / 2;

  // --- 繪製星空（填滿整個畫布，在影片和臉部特效的下方） ---
  noStroke();
  for (let star of stars) {
    fill(255, star.brightness);
    circle(star.x, star.y, star.size);
  }

  push();
  translate(x + videoW, y); // 將原點移到影片區域的右邊界中心，準備鏡像
  scale(-1, 1); // 水平翻轉
  image(capture, 0, 0, videoW, videoH); // 繪製影片，現在影片區域的左上角是 (0,0)

  // 2. 如果偵測到臉部，執行特效
  if (predictions.length > 0) {
    let face = predictions[0].scaledMesh;

    // --- 繪製黑色遮罩（挖洞效果） ---
    fill(0);
    noStroke();
    beginShape(); // 開始繪製多邊形
    // 外部大框，覆蓋整個影片顯示區域
    vertex(0, 0);
    vertex(videoW, 0);
    vertex(videoW, videoH);
    vertex(0, videoH);

    // 內部臉部輪廓孔洞 (FaceMesh 座標映射到影片顯示區域)
    beginContour();
    for (let i = 0; i < faceSilhouette.length; i++) {
      let p = face[faceSilhouette[i]];
      let vx = map(p[0], 0, curVW, 0, videoW);
      let vy = map(p[1], 0, curVH, 0, videoH);
      vertex(vx, vy);
    }
    endContour();
    endShape(CLOSE);

    // --- 繪製紅霓虹燈特徵線 ---
    stroke(255, 0, 0);
    strokeWeight(2);
    noFill();

    // 啟用 Canvas 的發光效果
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = color(255, 0, 0);

    const drawContour = (indices) => {
      beginShape();
      for (let i = 0; i < indices.length; i++) {
        let p = face[indices[i]];
        let vx = map(p[0], 0, curVW, 0, videoW);
        let vy = map(p[1], 0, curVH, 0, videoH);
        vertex(vx, vy);
      }
      endShape(CLOSE);
    };

    drawContour(rightEyeInner);
    drawContour(rightEyeOuter);
    // 繪製左眼內圈與外圈
    drawContour(leftEyeInner);
    drawContour(leftEyeOuter);
    drawContour(faceSilhouette);

    // 重設發光效果，避免影響其他繪圖
    drawingContext.shadowBlur = 0;
  }
  pop();
}

// 支援視窗縮放
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
}
