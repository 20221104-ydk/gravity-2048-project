// 개선 4: 시간 이벤트 — 플레이 시간이 쌓이면 판 바깥에서 무언가 날아온다
//  🚀 누리호: 판에 부딪혀 블록 최대 10개를 터뜨림 (3분, 6분, 9분 …)
//  🛸 외계 비행물체: 빈칸에 운석 블록 몇 개를 던지고 감 (2분, 5분, 8분 …)
// 주소 끝에 ?fast 를 붙이면 20초·40초 간격으로 빨리 나온다 (시연 영상용)

GameManager.FAST_EVENTS = /[?&]fast/.test(window.location.search);
GameManager.ROCKET_EVERY_SECONDS = GameManager.FAST_EVENTS ? 40 : 180;
GameManager.UFO_FIRST_SECONDS    = GameManager.FAST_EVENTS ? 20 : 120;
GameManager.UFO_EVERY_SECONDS    = GameManager.FAST_EVENTS ? 40 : 180;
GameManager.ROCKET_BLAST_COUNT   = 10;
GameManager.UFO_METEOR_MIN       = 2;
GameManager.UFO_METEOR_MAX       = 3;
GameManager.FLY_IMPACT_MS        = 900;  // space_theme.css 비행 애니메이션의 절반 지점
GameManager.FLY_TOTAL_MS         = 1800;
GameManager.CLOCK_TICK_MS        = 1000;

GameManager.ROCKET_SVG =
  '<svg viewBox="0 0 60 200" aria-hidden="true">' +
  '<path d="M30 0 C44 20 46 40 46 60 L46 160 L14 160 L14 60 C14 40 16 20 30 0Z" fill="#f4f6fa" stroke="#9aa3b5" stroke-width="2"/>' +
  '<path d="M14 120 L0 175 L14 165Z M46 120 L60 175 L46 165Z" fill="#c8ced9"/>' +
  '<circle cx="30" cy="55" r="9" fill="#cd2e3a"/>' +
  '<path d="M21 55 A9 9 0 0 0 39 55Z" fill="#0047a0"/>' +
  '<text x="30" y="95" font-size="11" font-weight="700" text-anchor="middle" fill="#0047a0" writing-mode="tb">KOREA</text>' +
  '<path d="M18 160 L42 160 L36 200 L24 200Z" fill="#ff9d2e"/>' +
  '</svg><span class="flyer-label">누리호</span>';

GameManager.prototype.startSpaceEventClock = function () {
  var self = this;
  this.playSeconds = 0;
  setInterval(function () { self.tickSpaceEventClock(); }, GameManager.CLOCK_TICK_MS);
};

// 다른 탭에 가 있거나 게임이 끝났을 때는 시간을 세지 않는다
GameManager.prototype.tickSpaceEventClock = function () {
  if (document.hidden || this.isGameTerminated()) return;
  this.playSeconds++;
  var seconds = this.playSeconds;

  if (seconds % GameManager.ROCKET_EVERY_SECONDS === 0) {
    this.launchFlyer("rocket");
  } else if (seconds >= GameManager.UFO_FIRST_SECONDS &&
             (seconds - GameManager.UFO_FIRST_SECONDS) % GameManager.UFO_EVERY_SECONDS === 0) {
    this.launchFlyer("ufo");
  }
};

GameManager.prototype.launchFlyer = function (kind) {
  var self = this;
  this.actuator.showFlyer(kind, kind === "rocket" ? GameManager.ROCKET_SVG : "🛸");
  setTimeout(function () {
    if (self.isGameTerminated()) return;
    self.flushSpaceEffects();
    self.prepareTiles();
    var changedCells = kind === "rocket" ? self.crashRocket() : self.dropMeteors();
    if (!self.movesAvailable()) self.over = true;
    self.lastBlastCells = changedCells;
    self.actuate();
    self.lastBlastCells = [];
  }, GameManager.FLY_IMPACT_MS);
};

GameManager.prototype.crashRocket = function () {
  var occupied = [];
  this.grid.eachCell(function (x, y, tile) {
    if (tile) occupied.push({ x: x, y: y });
  });
  var blastCells = [];
  var targets = this.pickRandomCells(occupied, GameManager.ROCKET_BLAST_COUNT);
  for (var i = 0; i < targets.length; i++) {
    this.blastCell(targets[i], blastCells);
  }
  return blastCells;
};

GameManager.prototype.dropMeteors = function () {
  var range = GameManager.UFO_METEOR_MAX - GameManager.UFO_METEOR_MIN + 1;
  var count = GameManager.UFO_METEOR_MIN + Math.floor(Math.random() * range);
  var targets = this.pickRandomCells(this.grid.availableCells(), count);
  for (var i = 0; i < targets.length; i++) {
    this.grid.insertTile(new Tile(targets[i], 0, "meteor"));
  }
  return targets;
};

GameManager.prototype.pickRandomCells = function (cells, count) {
  var shuffled = cells.slice();
  for (var i = shuffled.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var swap = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = swap;
  }
  return shuffled.slice(0, count);
};

// 판 바깥에서 날아와 부딪히고 지나가는 그림 (그리기는 HTMLActuator 몫)
HTMLActuator.prototype.showFlyer = function (kind, innerHtml) {
  var container = document.querySelector(".game-container");
  var flyer = document.createElement("div");
  flyer.className = "space-flyer flyer-" + kind;
  flyer.innerHTML = innerHtml;
  container.appendChild(flyer);

  setTimeout(function () {
    container.classList.add("board-shake");
  }, GameManager.FLY_IMPACT_MS);
  setTimeout(function () {
    container.classList.remove("board-shake");
    container.removeChild(flyer);
  }, GameManager.FLY_TOTAL_MS);
};
