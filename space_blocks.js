// 개선 3: 우주 특수 블록
// 같은 종류 2개를 합치면 효과가 터진다. 원본 game_manager.js를 덜 건드리려고 따로 뺐다.
//  ☀️ 태양: 가로줄+세로줄 십자 폭파   🟠 목성: 가로줄 폭파   🪐 토성: 세로줄 폭파
//  🌍 지구: 위·아래·양옆 블록 숫자 2배   ☄️ 운석: 합쳐진 칸이 사라짐

GameManager.SPECIAL_TYPES = ["sun", "jupiter", "saturn", "earth", "meteor"];
GameManager.SPECIAL_TILE_CHANCE = 0.1;
GameManager.MAX_SPECIAL_TILES_ON_BOARD = 4; // 너무 많으면 판이 막혀서 제한
GameManager.EFFECT_DELAY_MS = 220;          // 합쳐지는 움직임을 본 뒤에 터지도록

GameManager.prototype.canMerge = function (first, second) {
  if (first.special || second.special) return first.special === second.special;
  return first.value === second.value;
};

GameManager.prototype.countSpecialTiles = function () {
  var count = 0;
  this.grid.eachCell(function (x, y, tile) {
    if (tile && tile.special) count++;
  });
  return count;
};

GameManager.prototype.createRandomTile = function (cell) {
  var canAddSpecial = this.countSpecialTiles() < GameManager.MAX_SPECIAL_TILES_ON_BOARD;
  if (canAddSpecial && Math.random() < GameManager.SPECIAL_TILE_CHANCE) {
    var types = GameManager.SPECIAL_TYPES;
    return new Tile(cell, 0, types[Math.floor(Math.random() * types.length)]);
  }
  return new Tile(cell, Math.random() < 0.9 ? 2 : 4);
};

GameManager.prototype.scheduleSpaceEffects = function () {
  var self = this;
  this.effectTimer = setTimeout(function () {
    self.flushSpaceEffects();
  }, GameManager.EFFECT_DELAY_MS);
};

// 새 게임 때 기다리던 폭발을 버린다
GameManager.prototype.cancelSpaceEffects = function () {
  clearTimeout(this.effectTimer);
  this.effectTimer = null;
  this.pendingEffects = [];
};

// 기다리던 폭발을 지금 터뜨린다 (시간이 됐거나, 그 전에 다음 키를 눌렀을 때)
GameManager.prototype.flushSpaceEffects = function () {
  if (!this.effectTimer) return;
  var effects = this.pendingEffects;
  this.cancelSpaceEffects();

  this.prepareTiles();
  var blastCells = [];
  var self = this;
  effects.forEach(function (effect) {
    blastCells = blastCells.concat(self.applySpaceEffect(effect));
  });

  this.addRandomTile();
  if (!this.movesAvailable()) this.over = true;

  this.lastBlastCells = blastCells;
  this.actuate();
  this.lastBlastCells = [];
};

GameManager.prototype.applySpaceEffect = function (effect) {
  var blastCells = [];
  var position;

  var blastsRow = effect.type === "sun" || effect.type === "jupiter";
  var blastsColumn = effect.type === "sun" || effect.type === "saturn";

  if (blastsRow) {
    for (position = 0; position < this.size; position++) {
      this.blastCell({ x: position, y: effect.y }, blastCells);
    }
  }
  if (blastsColumn) {
    for (position = 0; position < this.size; position++) {
      this.blastCell({ x: effect.x, y: position }, blastCells);
    }
  }

  if (effect.type === "earth") {
    this.blastCell({ x: effect.x, y: effect.y }, blastCells);
    for (var direction = 0; direction < 4; direction++) {
      var vector = this.getVector(direction);
      this.doubleTile({ x: effect.x + vector.x, y: effect.y + vector.y }, blastCells);
    }
  } else if (effect.type === "meteor") {
    this.blastCell({ x: effect.x, y: effect.y }, blastCells);
  }
  return blastCells;
};

// 폭파된 숫자 블록의 값만큼 점수를 준다
GameManager.prototype.blastCell = function (cell, blastCells) {
  var tile = this.grid.cellContent(cell);
  if (!tile) return;
  this.score += tile.value;
  this.grid.removeTile(tile);
  blastCells.push(cell);
};

GameManager.prototype.doubleTile = function (cell, blastCells) {
  var tile = this.grid.cellContent(cell);
  if (!tile || tile.special) return;
  tile.value *= 2;
  this.score += tile.value;
  if (tile.value === 2048) this.won = true;
  blastCells.push(cell);
};
