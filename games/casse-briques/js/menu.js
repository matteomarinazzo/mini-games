import {
  fix_padding,
  fix_offsetX,
  fix_brickWidth,
  fix_offsetY,
  fix_brickHeight,
} from "./common.js";

const gridWidthSlider = document.getElementById("gridWidth");
const gridHeightSlider = document.getElementById("gridHeight");
const brickLivesSlider = document.getElementById("brickLives");
const widthValue = document.getElementById("widthValue");
const heightValue = document.getElementById("heightValue");
const livesValue = document.getElementById("livesValue");
const previewGrid = document.getElementById("previewGrid");
const totalBricksSpan = document.getElementById("totalBricks");
const totalHitsSpan = document.getElementById("totalHits");
const startGameBtn = document.getElementById("startGameBtn");

const MAX_LIVES_COLOR = 5;

gridWidthSlider.addEventListener("input", updatePreview);
gridHeightSlider.addEventListener("input", updatePreview);
brickLivesSlider.addEventListener("input", updatePreview);

function updatePreview() {
  const width = parseInt(gridWidthSlider.value);
  const height = parseInt(gridHeightSlider.value);
  const lives = parseInt(brickLivesSlider.value);

  widthValue.textContent = width;
  heightValue.textContent = height;
  livesValue.textContent = lives;

  const totalBricks = width * height;
  const totalHits = totalBricks * lives;

  totalBricksSpan.textContent = totalBricks;
  totalHitsSpan.textContent = totalHits;

  renderPreviewGrid(width, height, lives);
}

function renderPreviewGrid(width, height, lives) {
  previewGrid.innerHTML = "";
  previewGrid.style.setProperty("--cols", width);

  const colorClass = "lives-" + Math.min(lives, MAX_LIVES_COLOR);

  for (let i = 0; i < width * height; i++) {
    const brick = document.createElement("div");
    brick.className = "preview-brick " + colorClass;
    previewGrid.appendChild(brick);
  }
}

startGameBtn.addEventListener("click", startGame);

function startGame() {
  const width = parseInt(gridWidthSlider.value);
  const height = parseInt(gridHeightSlider.value);
  const lives = parseInt(brickLivesSlider.value);
  const difficulty = document.querySelector(
    'input[name="difficulty"]:checked',
  ).value;

  const config = {
    width,
    height,
    brickLives: lives,
    difficulty,
  };

  sessionStorage.setItem("breakoutConfig", JSON.stringify(config));

  window.location.href = "game.html";
}

function updateMaxGridWidth() {
  const maxWidth = Math.floor(
    (window.innerWidth + fix_padding - 2 * fix_offsetX) /
    (fix_brickWidth + fix_padding),
  );

  gridWidthSlider.max = Math.max(maxWidth, parseInt(gridWidthSlider.min));

  if (parseInt(gridWidthSlider.value) > maxWidth) {
    gridWidthSlider.value = maxWidth;
    widthValue.textContent = maxWidth;
  }
}

function updateMaxGridHeight() {
  const screenHeight = window.innerHeight;
  const screenWidth = window.innerWidth;

  let usableRatio = 0.65;

  if (screenWidth < screenHeight) {
    usableRatio = 0.5;
  } else {
    usableRatio = 0.55;
  }

  const usableHeight = screenHeight * usableRatio;

  const maxHeight = Math.floor(
    (usableHeight - fix_offsetY + fix_padding) /
    (fix_brickHeight + fix_padding),
  );

  gridHeightSlider.max = Math.max(maxHeight, parseInt(gridHeightSlider.min));

  if (parseInt(gridHeightSlider.value) > maxHeight) {
    gridHeightSlider.value = maxHeight;
    heightValue.textContent = maxHeight;
  }
}

updateMaxGridWidth();
updateMaxGridHeight();
window.addEventListener("resize", updateMaxGridWidth);

updatePreview();
