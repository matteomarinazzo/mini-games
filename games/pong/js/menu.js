const gameModeInputs = document.querySelectorAll('input[name="gameMode"]');
const orientationInputs = document.querySelectorAll(
  'input[name="orientation"]',
);
const paddleSizeSlider = document.getElementById("paddleSize");
const sizeValue = document.getElementById("sizeValue");
const startGameBtn = document.getElementById("startGameBtn");

const previewCanvas = document.getElementById("previewCanvas");
const previewPaddleLeft = document.getElementById("previewPaddleLeft");
const previewPaddleRight = document.getElementById("previewPaddleRight");
const modePreview = document.getElementById("modePreview");
const orientationPreview = document.getElementById("orientationPreview");
const paddleSizePreview = document.getElementById("paddleSizePreview");

const isMobile = window.matchMedia("(max-aspect-ratio: 1/1)").matches;
if (isMobile) {
  document.getElementById("orientationVertical").disabled = true;
  document.getElementById("orientationHorizontal").checked = true;
}

gameModeInputs.forEach((input) =>
  input.addEventListener("change", updatePreview),
);
orientationInputs.forEach((input) =>
  input.addEventListener("change", updatePreview),
);
paddleSizeSlider.addEventListener("input", updatePreview);

function updatePreview() {
  const gameMode = document.querySelector(
    'input[name="gameMode"]:checked',
  ).value;
  const orientation = document.querySelector(
    'input[name="orientation"]:checked',
  ).value;
  const paddleSize = parseInt(paddleSizeSlider.value);

  sizeValue.textContent = paddleSize;
  modePreview.textContent = gameMode === "pvp" ? "2 Joueurs" : "Contre IA";
  orientationPreview.textContent =
    orientation === "vertical" ? "Vertical (↔)" : "Horizontal (↕)";
  paddleSizePreview.textContent = paddleSize + "px";

  previewCanvas.style.setProperty("--paddle", paddleSize + "px");

  if (orientation === "vertical") {
    previewPaddleLeft.className = "preview-paddle left";
    previewPaddleRight.className = "preview-paddle right";
  } else {
    previewPaddleLeft.className = "preview-paddle top";
    previewPaddleRight.className = "preview-paddle bottom";
  }

  previewPaddleRight.classList.toggle("dim", gameMode === "ai");
}

startGameBtn.addEventListener("click", startGame);

function startGame() {
  const gameMode = document.querySelector(
    'input[name="gameMode"]:checked',
  ).value;
  const orientation = document.querySelector(
    'input[name="orientation"]:checked',
  ).value;
  const paddleSize = parseInt(paddleSizeSlider.value);
  const ballSpeed = document.querySelector(
    'input[name="ballSpeed"]:checked',
  ).value;

  const config = {
    gameMode,
    orientation,
    paddleSize,
    ballSpeed,
  };

  sessionStorage.setItem("pongConfig", JSON.stringify(config));

  window.location.href = "game.html";
}

updatePreview();
