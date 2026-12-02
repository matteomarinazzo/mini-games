const colorCountSlider = document.getElementById("colorCount");
const ballsPerTubeSlider = document.getElementById("ballsPerTube");
const emptyTubesSlider = document.getElementById("emptyTubes");

const colorValue = document.getElementById("colorValue");
const ballsValue = document.getElementById("ballsValue");
const emptyValue = document.getElementById("emptyValue");

const totalColors = document.getElementById("totalColors");
const totalTubes = document.getElementById("totalTubes");
const totalBalls = document.getElementById("totalBalls");

const startGameBtn = document.getElementById("startGameBtn");

colorCountSlider.addEventListener("input", updatePreview);
ballsPerTubeSlider.addEventListener("input", updatePreview);
emptyTubesSlider.addEventListener("input", updatePreview);

function updatePreview() {
  const colors = parseInt(colorCountSlider.value);
  const ballsPerTube = parseInt(ballsPerTubeSlider.value);
  const emptyTubes = parseInt(emptyTubesSlider.value);

  colorValue.textContent = colors;
  ballsValue.textContent = ballsPerTube;
  emptyValue.textContent = emptyTubes;

  totalColors.textContent = colors;
  totalTubes.textContent = colors + emptyTubes;
  totalBalls.textContent = colors * ballsPerTube;
}

startGameBtn.addEventListener("click", startGame);

function startGame() {
  const config = {
    colors: parseInt(colorCountSlider.value),
    ballsPerTube: parseInt(ballsPerTubeSlider.value),
    emptyTubes: parseInt(emptyTubesSlider.value),
    difficulty: document.querySelector('input[name="difficulty"]:checked').value,
  };

  sessionStorage.setItem("ballSortConfig", JSON.stringify(config));
  window.location.href = "game.html";
}

updatePreview();
