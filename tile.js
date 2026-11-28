// special: 우주 특수 블록 종류 (space_blocks.js). 특수 블록은 숫자가 없어 value 0
function Tile(position, value, special) {
  this.x                = position.x;
  this.y                = position.y;
  this.special          = special || null;
  this.value            = this.special ? 0 : (value || 2);

  this.previousPosition = null;
  this.mergedFrom       = null; // Tracks tiles that merged together
}

Tile.prototype.savePosition = function () {
  this.previousPosition = { x: this.x, y: this.y };
};

Tile.prototype.updatePosition = function (position) {
  this.x = position.x;
  this.y = position.y;
};

Tile.prototype.serialize = function () {
  return {
    position: {
      x: this.x,
      y: this.y
    },
    value: this.value,
    special: this.special
  };
};
