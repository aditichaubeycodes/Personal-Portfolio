// Typing animation
  const titles = ['MERN Stack Developer', 'Frontend Engineer', 'Full Stack Developer', 'React.js Developer'];
  let ti = 0, ci = 0, deleting = false;
  const el = document.getElementById('typing-text');

  function type() {
    const current = titles[ti];
    if (!deleting) {
      ci++;
      if (ci > current.length) { deleting = true; setTimeout(type, 1800); return; }
    } else {
      ci--;
      if (ci < 0) { deleting = false; ti = (ti + 1) % titles.length; ci = 0; setTimeout(type, 300); return; }
    }
    el.innerHTML = current.substring(0, ci) + ' &nbsp;<span class="typing-cursor"></span>';
    setTimeout(type, deleting ? 50 : 80);
  }
  setTimeout(type, 1400);

  // Scroll reveal
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((e, i) => {
      if (e.isIntersecting) {
        const delay = e.target.dataset.delay || 0;
        setTimeout(() => e.target.classList.add('visible'), delay);
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.12 });

  document.querySelectorAll('.reveal, .skill-card, .project-card, .timeline-item, .soft-tag').forEach((el, i) => {
    el.dataset.delay = (i % 4) * 80;
    observer.observe(el);
  });

function playVideo() {
  const v = document.getElementById('intro-video');
  const overlay = document.getElementById('video-overlay');
  overlay.style.display = 'none';
  v.play();
  v.addEventListener('pause', () => { overlay.style.display = 'flex'; });
  v.addEventListener('ended', () => { overlay.style.display = 'flex'; });
}

// ── MUSIC ENGINE ──────────────────────────────────────────────
let audioCtx = null, masterGain = null, allNodes = [], soundOn = false;

// Musical scale: A minor pentatonic (A3 C4 D4 E4 G4 A4 C5 E5)
const NOTES = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 659.25];

function note(ctx, freq, startTime, duration, vol=0.08, type='sine') {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  // gentle pitch drift for warmth
  osc.frequency.linearRampToValueAtTime(freq * 1.002, startTime + duration);
  env.gain.setValueAtTime(0, startTime);
  env.gain.linearRampToValueAtTime(vol, startTime + 0.08);
  env.gain.setValueAtTime(vol, startTime + duration - 0.15);
  env.gain.linearRampToValueAtTime(0, startTime + duration);
  osc.connect(env); env.connect(masterGain);
  osc.start(startTime); osc.stop(startTime + duration + 0.02);
  allNodes.push(osc, env);
}

function buildMusic(ctx) {
  const now = ctx.currentTime;

  // ── 1. Deep bass pad (continuous) ──
  const bass = ctx.createOscillator();
  const bassGain = ctx.createGain();
  bass.type = 'sine';
  bass.frequency.setValueAtTime(55, now); // A1
  bassGain.gain.setValueAtTime(0, now);
  bassGain.gain.linearRampToValueAtTime(0.09, now + 2);
  bass.connect(bassGain); bassGain.connect(masterGain);
  bass.start(now);
  allNodes.push(bass, bassGain);

  // ── 2. Warm chord pad (A minor) ──
  [[110,0.045],[165,0.03],[220,0.025],[277,0.018]].forEach(([freq, vol]) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(vol, now + 3);
    o.connect(g); g.connect(masterGain);
    o.start(now);
    allNodes.push(o, g);
  });

  // ── 3. Reverb-like delay effect ──
  const delay = ctx.createDelay(1.5);
  const delayGain = ctx.createGain();
  const feedback = ctx.createGain();
  delay.delayTime.setValueAtTime(0.45, now);
  delayGain.gain.setValueAtTime(0.35, now);
  feedback.gain.setValueAtTime(0.4, now);
  delay.connect(feedback); feedback.connect(delay);
  delay.connect(delayGain); delayGain.connect(masterGain);
  allNodes.push(delay, delayGain, feedback);

  // ── 4. Pluck melody — arpeggio loop every 8 beats ──
  const BPM = 72, beat = 60 / BPM;
  const melody = [0,2,3,4, 2,0,4,3, 1,3,4,6, 2,0,3,4]; // indices into NOTES
  const rhythm  = [1,0.5,0.5,1, 0.5,1,0.5,0.5, 1,0.5,1,0.5, 0.5,0.5,1,1];

  function scheduleMelody(startAt, loops=6) {
    let t = startAt;
    for (let loop = 0; loop < loops; loop++) {
      melody.forEach((ni, i) => {
        const freq = NOTES[ni];
        const dur = rhythm[i] * beat * 1.6;
        const vol = 0.055 + (i % 4 === 0 ? 0.02 : 0);
        note(ctx, freq, t, dur, vol, 'sine');
        // Add to delay for reverb feel
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(freq * 2, t);
        g2.gain.setValueAtTime(0, t);
        g2.gain.linearRampToValueAtTime(0.018, t + 0.05);
        g2.gain.linearRampToValueAtTime(0, t + dur * 0.8);
        o2.connect(g2); g2.connect(delay);
        o2.start(t); o2.stop(t + dur + 0.05);
        allNodes.push(o2, g2);
        t += rhythm[i] * beat;
      });
    }
  }
  scheduleMelody(now + 1.5);

  // ── 5. Gentle hi-hat shimmer ──
  function shimmer(startAt, count=48) {
    for (let i = 0; i < count; i++) {
      const t = startAt + i * beat * 0.5;
      const buf = ctx.createBuffer(1, ctx.sampleRate * 0.05, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass'; hpf.frequency.value = 8000;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.012, t);
      hg.gain.linearRampToValueAtTime(0, t + 0.04);
      src.connect(hpf); hpf.connect(hg); hg.connect(masterGain);
      src.start(t);
      allNodes.push(src, hpf, hg);
    }
  }
  shimmer(now + 2);

  // ── 6. Soft low-pass sweep for ambience ──
  const noise = ctx.createOscillator();
  const noiseG = ctx.createGain();
  const lpf = ctx.createBiquadFilter();
  noise.type = 'sawtooth';
  noise.frequency.setValueAtTime(27.5, now);
  lpf.type = 'lowpass'; lpf.frequency.setValueAtTime(180, now);
  lpf.frequency.linearRampToValueAtTime(320, now + 15);
  noiseG.gain.setValueAtTime(0, now);
  noiseG.gain.linearRampToValueAtTime(0.022, now + 4);
  noise.connect(lpf); lpf.connect(noiseG); noiseG.connect(masterGain);
  noise.start(now);
  allNodes.push(noise, noiseG, lpf);
}

function startMusic() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.72, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  buildMusic(audioCtx);
  soundOn = true;
  const btn = document.getElementById('sound-btn');
  btn.textContent = '🎵';
  btn.classList.add('playing');
}

function stopMusic() {
  allNodes.forEach(n => { try { n.stop ? n.stop(0) : n.disconnect(); } catch(e){} });
  allNodes = [];
  soundOn = false;
  const btn = document.getElementById('sound-btn');
  btn.textContent = '🔇';
  btn.classList.remove('playing');
}

// Auto-start on first user interaction anywhere on page
let musicStarted = false;
function autoStart() {
  if (!musicStarted) {
    musicStarted = true;
    startMusic();
    document.removeEventListener('click', autoStart);
    document.removeEventListener('scroll', autoStart);
    document.removeEventListener('keydown', autoStart);
  }
}
document.addEventListener('click', autoStart);
document.addEventListener('scroll', autoStart);
document.addEventListener('keydown', autoStart);

// Manual toggle button
document.getElementById('sound-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!musicStarted) { musicStarted = true; startMusic(); }
  else if (soundOn) stopMusic();
  else startMusic();
});