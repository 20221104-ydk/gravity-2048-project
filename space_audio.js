// 개선 4: 배경음악 + 폭발 효과음
// audio 폴더에 파일을 넣으면 그 소리를 쓴다:
//   audio/bgm.mp3        배경음악 (없으면 코드로 만든 기본 음악)
//   audio/explosion.mp3  폭발 효과음 (없으면 코드로 만든 "쾅" 소리)
// 켜고 끈 상태는 브라우저에 저장해서 다음에 열어도 유지한다.

function SpaceAudio() {
  this.musicOn   = localStorage.getItem(SpaceAudio.MUSIC_KEY) !== "off";
  this.effectsOn = localStorage.getItem(SpaceAudio.EFFECTS_KEY) !== "off";

  this.music = this.loadFirstExisting(SpaceAudio.MUSIC_FILES);
  this.music.loop = true;
  this.musicLevel   = this.loadLevel(SpaceAudio.MUSIC_LEVEL_KEY, SpaceAudio.DEFAULT_MUSIC_LEVEL);
  this.effectsLevel = this.loadLevel(SpaceAudio.EFFECTS_LEVEL_KEY, SpaceAudio.DEFAULT_EFFECTS_LEVEL);
  this.music.volume = this.musicLevel / 100;

  this.explosion = this.loadFirstExisting(SpaceAudio.EXPLOSION_FILES);
  this.explosion.volume = this.effectsLevel / 100;

  this.audioContext = null;
  this.bindButtons();
  this.startMusicOnFirstInput();
}

// 윈도우가 확장자를 숨겨서 "bgm.mp3"로 이름을 바꾸면 실제로는 "bgm.mp3.mp3"가 되기 쉬워 둘 다 찾는다
SpaceAudio.MUSIC_FILES     = ["audio/bgm.mp3", "audio/bgm.mp3.mp3"];
SpaceAudio.EXPLOSION_FILES = ["audio/explosion.mp3", "audio/explosion.mp3.mp3"];

// 앞 이름이 없으면 다음 이름을 시도하고, 다 없으면 missing 표시 (그때는 코드로 만든 소리)
SpaceAudio.prototype.loadFirstExisting = function (paths) {
  var audio = new Audio(paths[0]);
  var index = 0;
  audio.missing = false;
  audio.addEventListener("error", function () {
    index++;
    if (index < paths.length) {
      audio.src = paths[index];
    } else {
      audio.missing = true;
      audio.dispatchEvent(new Event("allmissing"));
    }
  });
  return audio;
};
// 소리 크기는 0~100 단계로 저장한다
SpaceAudio.DEFAULT_MUSIC_LEVEL   = 40;
SpaceAudio.DEFAULT_EFFECTS_LEVEL = 80;
SpaceAudio.MUSIC_LEVEL_KEY       = "spaceMusicLevel";
SpaceAudio.EFFECTS_LEVEL_KEY     = "spaceEffectsLevel";

SpaceAudio.prototype.loadLevel = function (key, defaultLevel) {
  var saved = parseInt(localStorage.getItem(key), 10);
  return isNaN(saved) ? defaultLevel : Math.min(100, Math.max(0, saved));
};

SpaceAudio.prototype.setMusicLevel = function (level) {
  this.musicLevel = level;
  this.music.volume = level / 100;
  localStorage.setItem(SpaceAudio.MUSIC_LEVEL_KEY, level);
  this.updateButtons();
};

SpaceAudio.prototype.setEffectsLevel = function (level) {
  this.effectsLevel = level;
  this.explosion.volume = level / 100;
  localStorage.setItem(SpaceAudio.EFFECTS_LEVEL_KEY, level);
  this.updateButtons();
};
SpaceAudio.MUSIC_KEY      = "spaceMusic";
SpaceAudio.EFFECTS_KEY    = "spaceEffects";
SpaceAudio.SYNTH_SECONDS  = 0.5;

// 크롬은 키·클릭을 한 "그 순간"에 만든 소리 장치만 허락한다.
// 폭발은 0.22초 뒤에 나므로, 입력이 있을 때마다 소리 장치를 미리 깨워 둔다.
SpaceAudio.prototype.startMusicOnFirstInput = function () {
  var self = this;
  var musicStarted = false;
  var unlock = function () {
    self.getAudioContext();
    if (!musicStarted && self.musicOn) {
      musicStarted = true;
      self.playMusic();
    }
  };
  document.addEventListener("keydown", unlock);
  document.addEventListener("pointerdown", unlock);
};

SpaceAudio.prototype.getAudioContext = function () {
  var AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!this.audioContext) this.audioContext = new AudioContextClass();
  if (this.audioContext.state === "suspended") this.audioContext.resume();
  return this.audioContext;
};

SpaceAudio.prototype.playMusic = function () {
  var self = this;
  var playing = this.music.play();
  if (playing && playing.catch) {
    playing.catch(function () {
      // 넣은 음악 파일이 우선. 아직 다음 이름을 찾는 중이면 찾을 때까지 기다린다
      if (self.music.missing) {
        if (self.musicOn) self.startSynthMusic();
        return;
      }
      self.music.addEventListener("canplay", function () {
        if (self.musicOn) self.music.play();
      }, { once: true });
      self.music.addEventListener("allmissing", function () {
        if (self.musicOn) self.startSynthMusic();
      }, { once: true });
    });
  }
};

SpaceAudio.prototype.stopMusic = function () {
  this.music.pause();
  clearInterval(this.synthMusicTimer);
  this.synthMusicTimer = null;
};

SpaceAudio.prototype.toggleMusic = function () {
  this.musicOn = !this.musicOn;
  localStorage.setItem(SpaceAudio.MUSIC_KEY, this.musicOn ? "on" : "off");
  if (this.musicOn) this.playMusic();
  else this.stopMusic();
  this.updateButtons();
};

// 기본 음악: 낮은 화음 위로 우주풍 아르페지오(화음을 한 음씩 짚기)가 돈다
SpaceAudio.SYNTH_NOTES = [220, 261.63, 329.63, 392, 329.63, 261.63, 196, 246.94]; // 라·도·미·솔…
SpaceAudio.SYNTH_NOTE_SECONDS = 0.32;
SpaceAudio.SYNTH_MUSIC_VOLUME = 0.06;

SpaceAudio.prototype.startSynthMusic = function () {
  if (this.synthMusicTimer || !this.getAudioContext()) return;
  var self = this;
  var noteIndex = 0;
  this.synthMusicTimer = setInterval(function () {
    var notes = SpaceAudio.SYNTH_NOTES;
    var volume = SpaceAudio.SYNTH_MUSIC_VOLUME * self.musicLevel / SpaceAudio.DEFAULT_MUSIC_LEVEL;
    self.playTone(notes[noteIndex % notes.length], "triangle", SpaceAudio.SYNTH_NOTE_SECONDS * 1.5, volume, 0);
    if (noteIndex % notes.length === 0) {
      self.playTone(notes[0] / 2, "sine", SpaceAudio.SYNTH_NOTE_SECONDS * notes.length, volume, 0);
    }
    noteIndex++;
  }, SpaceAudio.SYNTH_NOTE_SECONDS * 1000);
};

SpaceAudio.prototype.playTone = function (frequency, waveType, seconds, volume, delaySeconds) {
  var context = this.audioContext;
  var oscillator = context.createOscillator();
  var gain = context.createGain();
  var now = context.currentTime + delaySeconds;
  oscillator.type = waveType;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, now);
  // exponentialRamp는 0을 못 받아서 아주 작은 값을 바닥으로 둔다
  var peak = Math.max(0.0001, volume);
  gain.gain.exponentialRampToValueAtTime(peak, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + seconds);
};

SpaceAudio.prototype.toggleEffects = function () {
  this.effectsOn = !this.effectsOn;
  localStorage.setItem(SpaceAudio.EFFECTS_KEY, this.effectsOn ? "on" : "off");
  this.updateButtons();
};

SpaceAudio.prototype.playExplosion = function () {
  if (!this.effectsOn) return;
  if (!this.explosion.missing) {
    this.explosion.currentTime = 0;
    var self = this;
    var playing = this.explosion.play();
    if (playing && playing.catch) {
      playing.catch(function () { self.playSynthExplosion(); });
    }
  } else {
    this.playSynthExplosion();
  }
};

// 블록을 움직일 때 "띠롱~": 짧은 높은 음 두 개가 올라가며 울린다 (효과음 크기를 따름)
SpaceAudio.MOVE_NOTES = [987.77, 1318.51]; // 시 → 미
SpaceAudio.MOVE_NOTE_GAP_SECONDS = 0.07;
SpaceAudio.MOVE_NOTE_SECONDS = 0.28;
SpaceAudio.MOVE_VOLUME_RATIO = 0.25; // 자주 나는 소리라 폭발보다 작게

SpaceAudio.prototype.playMove = function () {
  if (!this.effectsOn || !this.getAudioContext()) return;
  var volume = this.effectsLevel / 100 * SpaceAudio.MOVE_VOLUME_RATIO;
  var self = this;
  SpaceAudio.MOVE_NOTES.forEach(function (frequency, index) {
    self.playTone(frequency, "sine", SpaceAudio.MOVE_NOTE_SECONDS, volume, index * SpaceAudio.MOVE_NOTE_GAP_SECONDS);
  });
};

// 파일이 없을 때: 잡음을 점점 어둡고 작게 만들어 "쾅" 소리를 낸다
SpaceAudio.prototype.playSynthExplosion = function () {
  var context = this.getAudioContext();
  if (!context) return;
  var length = Math.floor(context.sampleRate * SpaceAudio.SYNTH_SECONDS);
  var buffer = context.createBuffer(1, length, context.sampleRate);
  var samples = buffer.getChannelData(0);
  for (var i = 0; i < length; i++) {
    samples[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2);
  }

  var source = context.createBufferSource();
  source.buffer = buffer;

  var filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(3000, context.currentTime);
  filter.frequency.exponentialRampToValueAtTime(80, context.currentTime + SpaceAudio.SYNTH_SECONDS);

  var gain = context.createGain();
  gain.gain.value = this.effectsLevel / 100;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
};

SpaceAudio.prototype.bindButtons = function () {
  var self = this;
  var musicButton = document.querySelector(".music-button");
  var effectsButton = document.querySelector(".effects-button");
  if (musicButton) musicButton.addEventListener("click", function () { self.toggleMusic(); });
  if (effectsButton) effectsButton.addEventListener("click", function () { self.toggleEffects(); });

  var musicSlider = document.querySelector(".music-volume");
  var effectsSlider = document.querySelector(".effects-volume");
  if (musicSlider) {
    musicSlider.value = this.musicLevel;
    musicSlider.addEventListener("input", function () { self.setMusicLevel(Number(musicSlider.value)); });
  }
  if (effectsSlider) {
    effectsSlider.value = this.effectsLevel;
    effectsSlider.addEventListener("input", function () { self.setEffectsLevel(Number(effectsSlider.value)); });
  }
  this.updateButtons();
};

SpaceAudio.prototype.updateButtons = function () {
  var musicButton = document.querySelector(".music-button");
  var effectsButton = document.querySelector(".effects-button");
  if (musicButton) {
    musicButton.textContent = this.musicOn ? "🎵 음악 켜짐" : "🎵 음악 꺼짐";
    musicButton.classList.toggle("disabled", !this.musicOn);
  }
  if (effectsButton) {
    effectsButton.textContent = this.effectsOn ? "💥 효과음 켜짐" : "💥 효과음 꺼짐";
    effectsButton.classList.toggle("disabled", !this.effectsOn);
  }
  var musicLabel = document.querySelector(".music-level");
  var effectsLabel = document.querySelector(".effects-level");
  if (musicLabel) musicLabel.textContent = this.musicLevel;
  if (effectsLabel) effectsLabel.textContent = this.effectsLevel;
};
