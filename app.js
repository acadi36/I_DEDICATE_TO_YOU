(() => {
  const CONFIG = window.DEDICATION_CONFIG || {};

  const THEME_HEART_COLORS = {
    'calido-pastel': ['#d98276', '#e69d92', '#f2b5a7', '#c96f63', '#f7d1c6'],
    'oscuro-neon': ['#ff5ca8', '#ff85c0', '#c084fc', '#ff99cc', '#f472b6'],
    polaroid: ['#6d7b68', '#8c9986', '#b89f8d', '#a67b73', '#c8b8a8'],
  };

  const PLACEHOLDER_COVER_DATA_URI =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <defs>
          <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#f6ddd6"/>
            <stop offset="55%" stop-color="#f3e7d9"/>
            <stop offset="100%" stop-color="#e8d3c5"/>
          </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#g)"/>
        <circle cx="300" cy="270" r="108" fill="none" stroke="#c88d82" stroke-width="2" opacity="0.45"/>
        <circle cx="300" cy="270" r="72" fill="none" stroke="#c88d82" stroke-width="2" opacity="0.35"/>
        <g fill="none" stroke="#b66f64" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.8">
          <path d="M276 312V226l78-16v82"/>
          <circle cx="258" cy="316" r="18"/>
          <circle cx="336" cy="296" r="18"/>
        </g>
        <text x="300" y="458" text-anchor="middle" font-family="Georgia, serif" font-style="italic" font-size="26" fill="#7a665f" opacity="0.85">
          Cargando portada...
        </text>
      </svg>
    `);

  function extractVideoId(input) {
    const value = String(input || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(value)) return value;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      if (host === 'youtu.be' || host === 'www.youtu.be') {
        const id = url.pathname.replace(/^\/+/, '').split('/')[0];
        if (/^[A-Za-z0-9_-]{11}$/.test(id)) return id;
      }
      if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
        const v = url.searchParams.get('v');
        if (v && /^[A-Za-z0-9_-]{11}$/.test(v)) return v;
        const parts = url.pathname.split('/').filter(Boolean);
        for (let i = 0; i < parts.length - 1; i++) {
          if (['embed', 'shorts', 'live', 'v'].includes(parts[i])) {
            if (/^[A-Za-z0-9_-]{11}$/.test(parts[i + 1])) return parts[i + 1];
          }
        }
      }
    } catch {
      // No era una URL válida
    }
    return '';
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }

  // Aplicar tema
  const validThemes = ['calido-pastel', 'oscuro-neon', 'polaroid'];
  const activeTheme = validThemes.includes(CONFIG.theme) ? CONFIG.theme : 'calido-pastel';
  document.documentElement.setAttribute('data-theme', activeTheme);

  // Referencias del DOM
  const hero = document.getElementById('hero');
  const heroTitleEl = document.getElementById('hero-title');
  const heroHighlightEl = document.getElementById('hero-highlight');
  const openBtn = document.getElementById('open-btn');
  const mainContent = document.getElementById('main-content');

  const coverImage = document.getElementById('cover-image');
  const coverCaptionEl = document.getElementById('cover-caption');
  const songTitleEl = document.getElementById('song-title');
  const songArtistEl = document.getElementById('song-artist');

  const playerCard = document.getElementById('player-card');
  const playToggleBtn = document.getElementById('play-toggle-btn');
  const iconPlay = document.getElementById('icon-play');
  const iconPause = document.getElementById('icon-pause');
  const progressBar = document.getElementById('progress-bar');
  const currentTimeEl = document.getElementById('current-time');
  const durationTimeEl = document.getElementById('duration-time');
  const statusEl = document.getElementById('player-status');

  const lyricsCard = document.getElementById('lyrics-card');
  const lyricsBadgeEl = document.getElementById('lyrics-badge');
  const lyricDisplay = document.getElementById('lyric-display');
  const lyricOriginalEl = document.getElementById('lyric-original');
  const lyricTranslationEl = document.getElementById('lyric-translation');
  const translationToggleBtn = document.getElementById('translation-toggle');

  const dedicationDateEl = document.getElementById('dedication-date');
  const closingMessageEl = document.getElementById('closing-message');
  const likeBtn = document.getElementById('like-btn');
  const likeBtnTextEl = document.getElementById('like-btn-text');
  const likeFeedbackEl = document.getElementById('like-feedback');
  const heartsLayer = document.getElementById('hearts-layer');
  const sunsetCanvas = document.getElementById('sunset-canvas');

  // Inicializar textos base
  heroTitleEl.textContent = CONFIG.heroTitle || 'Esta canción me recuerda a ti,';
  heroHighlightEl.textContent = CONFIG.heroHighlight || 'mi querida Pandy';
  openBtn.textContent = CONFIG.heroButtonText || 'Te la dedico';
  coverCaptionEl.textContent = CONFIG.coverCaption || 'Para mi querida Pandy';
  songTitleEl.textContent = CONFIG.songTitle || 'Cargando canción...';
  songArtistEl.textContent = CONFIG.songArtist || 'Buscando información de YouTube...';
  closingMessageEl.textContent = CONFIG.closingMessage || 'Te quiero...';
  likeBtnTextEl.textContent = CONFIG.likeButtonText || '¿Te gusta?';

  const formattedDate =
    CONFIG.date && CONFIG.date.trim() !== ''
      ? CONFIG.date.trim()
      : new Intl.DateTimeFormat('es-ES', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(new Date());
  dedicationDateEl.textContent = formattedDate;

  // Inicializar atardecer dinámico
  const sunset =
    typeof window.createDynamicSunset === 'function'
      ? window.createDynamicSunset(sunsetCanvas, { theme: activeTheme })
      : { setProgress() {} };

  const videoId = extractVideoId(CONFIG.YOUTUBE_URL);

  // ============================================================
  // 1. PORTADA AUTOMÁTICA DE YOUTUBE (con respaldo inteligente)
  // ============================================================
  function loadBestThumbnail(candidates) {
    const queue = [...new Set(candidates.filter(Boolean))];
    if (queue.length === 0) {
      coverImage.src = PLACEHOLDER_COVER_DATA_URI;
      return;
    }

    const tryNext = (index) => {
      if (index >= queue.length) {
        coverImage.src = PLACEHOLDER_COVER_DATA_URI;
        return;
      }
      const url = queue[index];
      const probe = new Image();
      probe.referrerPolicy = 'no-referrer';
      probe.onload = () => {
        // YouTube devuelve un placeholder gris de 120x90 si no existe maxresdefault
        if (probe.naturalWidth <= 120 && index < queue.length - 1) {
          tryNext(index + 1);
        } else {
          coverImage.src = url;
        }
      };
      probe.onerror = () => tryNext(index + 1);
      probe.src = url;
    };

    tryNext(0);
  }

  coverImage.src = PLACEHOLDER_COVER_DATA_URI;
  const initialThumbnails = CONFIG.coverImageUrl
    ? [CONFIG.coverImageUrl]
    : videoId
      ? [
          `https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
        ]
      : [];
  loadBestThumbnail(initialThumbnails);

  // ============================================================
  // 2. LETRA SINCRONIZADA
  // ============================================================
  let sortedLyrics = Array.isArray(CONFIG.LYRICS)
    ? [...CONFIG.LYRICS].sort((a, b) => a.time - b.time)
    : [];
  let hasAnyTranslation = sortedLyrics.some(
    (line) => typeof line.translation === 'string' && line.translation.trim() !== ''
  );
  let showTranslation = Boolean(CONFIG.showTranslation) && hasAnyTranslation;
  let activeLyricIndex = -1;
  let lyricSwapTimer = null;

  function setLyricsBadge(text) {
    if (!lyricsBadgeEl) return;
    if (!text) {
      lyricsBadgeEl.classList.add('hidden');
      return;
    }
    lyricsBadgeEl.textContent = text;
    lyricsBadgeEl.classList.remove('hidden');
  }

  function updateTranslationVisibility() {
    hasAnyTranslation = sortedLyrics.some(
      (line) => typeof line.translation === 'string' && line.translation.trim() !== ''
    );
    if (!hasAnyTranslation) {
      translationToggleBtn.classList.add('hidden');
      lyricTranslationEl.classList.add('hidden');
      return;
    }
    translationToggleBtn.classList.remove('hidden');
    translationToggleBtn.textContent = showTranslation
      ? 'Ocultar traducción'
      : 'Mostrar traducción';
    translationToggleBtn.setAttribute('aria-pressed', String(showTranslation));
    const currentLine = sortedLyrics[activeLyricIndex];
    const shouldShow =
      showTranslation && Boolean(currentLine?.translation?.trim());
    lyricTranslationEl.classList.toggle('hidden', !shouldShow);
  }

  function findActiveLyricIndex(seconds) {
    let idx = -1;
    for (let i = 0; i < sortedLyrics.length; i++) {
      if (seconds >= sortedLyrics[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }

  function renderLyric(index, animate = true) {
    const line = sortedLyrics[index];
    if (!line) return;

    const applyText = () => {
      lyricOriginalEl.textContent = line.original || '';
      lyricTranslationEl.textContent = line.translation || '';
      const shouldShow =
        showTranslation && Boolean(line.translation && line.translation.trim());
      lyricTranslationEl.classList.toggle('hidden', !shouldShow);
    };

    if (lyricSwapTimer !== null) {
      window.clearTimeout(lyricSwapTimer);
      lyricSwapTimer = null;
    }

    if (!animate) {
      applyText();
      lyricDisplay.classList.remove('is-exiting');
      lyricDisplay.classList.add('is-active');
      return;
    }

    lyricDisplay.classList.remove('is-active');
    lyricDisplay.classList.add('is-exiting');

    lyricSwapTimer = window.setTimeout(() => {
      applyText();
      lyricDisplay.classList.remove('is-exiting');
      void lyricDisplay.offsetWidth;
      lyricDisplay.classList.add('is-active');
      lyricSwapTimer = null;
    }, 180);
  }

  function syncLyrics(seconds, animate = true) {
    if (sortedLyrics.length === 0) return;
    const nextIdx = findActiveLyricIndex(seconds);
    if (nextIdx === -1) {
      if (activeLyricIndex !== -1) {
        activeLyricIndex = -1;
        lyricOriginalEl.textContent = '♪';
        lyricTranslationEl.classList.add('hidden');
      }
      return;
    }
    if (nextIdx === activeLyricIndex) return;
    activeLyricIndex = nextIdx;
    renderLyric(nextIdx, animate);
  }

  function setLyricsDataset(newLines, badgeLabel = '') {
    sortedLyrics = Array.isArray(newLines)
      ? [...newLines].sort((a, b) => a.time - b.time)
      : [];
    activeLyricIndex = -1;
    setLyricsBadge(badgeLabel);
    updateTranslationVisibility();

    if (sortedLyrics.length === 0) {
      lyricOriginalEl.textContent = 'No encontramos la letra de esta canción.';
      lyricTranslationEl.textContent = '';
      lyricTranslationEl.classList.add('hidden');
      return;
    }

    const currentSec =
      player && isPlayerReady ? player.getCurrentTime() : 0;
    const idx = findActiveLyricIndex(currentSec);
    if (idx >= 0) {
      activeLyricIndex = idx;
      renderLyric(idx, false);
    } else {
      lyricOriginalEl.textContent = '♪';
      lyricTranslationEl.classList.add('hidden');
    }
  }

  translationToggleBtn.addEventListener('click', () => {
    showTranslation = !showTranslation;
    updateTranslationVisibility();
  });

  // ============================================================
  // 3. INVESTIGACIÓN AUTOMÁTICA (Metadatos + Letra)
  //    Funciona tanto con server.py en local como 100% estático
  //    en GitHub Pages / Netlify / Vercel (vía CORS).
  // ============================================================
  const IS_LOCAL_HOST =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const NOISE_PATTERNS = [
    /\(\s*official\s+(music\s+)?video\s*\)/gi,
    /\[\s*official\s+(music\s+)?video\s*\]/gi,
    /\(\s*official\s+audio\s*\)/gi,
    /\[\s*official\s+audio\s*\]/gi,
    /\(\s*official\s+lyric\s+video\s*\)/gi,
    /\[\s*official\s+lyric\s+video\s*\]/gi,
    /\(\s*lyric(?:s)?\s*(?:video)?\s*\)/gi,
    /\[\s*lyric(?:s)?\s*(?:video)?\s*\]/gi,
    /\(\s*audio\s*\)/gi,
    /\[\s*audio\s*\]/gi,
    /\(\s*visualizer\s*\)/gi,
    /\[\s*visualizer\s*\]/gi,
    /\(\s*hd\s*\)/gi,
    /\[\s*hd\s*\]/gi,
    /\(\s*4k\s*\)/gi,
    /\[\s*4k\s*\]/gi,
    /\(\s*from\s+the\s+vault\s*\)/gi,
    /\(\s*taylor['’]s\s+version\s*\)/gi,
    /\(\s*remastered(?:\s+\d{4})?\s*\)/gi,
    /\(\s*sub\.?\s*español\s*\)/gi,
    /\[\s*sub\.?\s*español\s*\]/gi,
    /\(\s*español\s*\)/gi,
    /\(\s*traducida\s*\)/gi,
    /\bfeat\.?.*$/gi,
    /\bft\.?.*$/gi,
  ];

  const LRC_LINE_RE = /^\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]\s*(.*)$/;

  function cleanTitleAndArtist(rawTitle, rawAuthor) {
    let author = String(rawAuthor || '')
      .replace(/\s*-\s*topic\s*$/i, '')
      .replace(/\s*vevo\s*$/i, '')
      .trim();
    let title = String(rawTitle || '').trim();

    if (title.includes(' - ')) {
      const idx = title.indexOf(' - ');
      const left = title.slice(0, idx).trim();
      const right = title.slice(idx + 3).trim();
      if (left && right) {
        if (
          !author ||
          left.toLowerCase().includes(author.toLowerCase()) ||
          author.toLowerCase().includes(left.toLowerCase()) ||
          left.split(/\s+/).length <= 4
        ) {
          author = left;
          title = right;
        }
      }
    }

    for (const pattern of NOISE_PATTERNS) {
      title = title.replace(pattern, '');
    }

    title = title
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[\s\-–—]+|[\s\-–—]+$/g, '');

    return {
      title: title || String(rawTitle || '').trim(),
      artist: author,
    };
  }

  function parseLrc(lrcText) {
    const lines = [];
    for (const rawLine of String(lrcText || '').split(/\r?\n/)) {
      const m = rawLine.trim().match(LRC_LINE_RE);
      if (!m) continue;
      const mins = parseInt(m[1], 10);
      const secs = parseInt(m[2], 10);
      const fracStr = m[3] || '0';
      const frac =
        fracStr.length === 1
          ? parseInt(fracStr, 10) / 10
          : fracStr.length === 2
            ? parseInt(fracStr, 10) / 100
            : parseInt(fracStr.slice(0, 3), 10) / 1000;
      const text = (m[4] || '').trim();
      if (!text) continue;
      lines.push({
        time: Math.round((mins * 60 + secs + frac) * 100) / 100,
        original: text,
        translation: '',
      });
    }
    lines.sort((a, b) => a.time - b.time);
    return lines;
  }

  function distributePlainLyrics(plainText, duration) {
    const rawLines = String(plainText || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (rawLines.length === 0) return [];
    const safeDuration =
      duration && duration > 10 ? duration : Math.max(rawLines.length * 4, 60);
    const start = Math.min(4, safeDuration * 0.04);
    const end = Math.max(start + 5, safeDuration * 0.94);
    const step = (end - start) / Math.max(rawLines.length, 1);
    return rawLines.map((line, i) => ({
      time: Math.round((start + i * step) * 100) / 100,
      original: line,
      translation: '',
    }));
  }

  function scoreLyricCandidate(item, targetTitle, targetArtist, targetDuration) {
    let score = 0;
    if (item.syncedLyrics) score += 100;
    else if (item.plainLyrics) score += 35;
    else return -1000;

    const candTitle = String(item.trackName || '').toLowerCase();
    const candArtist = String(item.artistName || '').toLowerCase();
    const tTitle = String(targetTitle || '').toLowerCase();
    const tArtist = String(targetArtist || '').toLowerCase();

    if (tArtist && (candArtist.includes(tArtist) || tArtist.includes(candArtist))) {
      score += 40;
    }

    const titleWords = (tTitle.match(/[a-z0-9áéíóúñ]+/g) || []).filter(
      (w) => w.length > 1
    );
    if (titleWords.length > 0) {
      const hits = titleWords.filter((w) => candTitle.includes(w)).length;
      score += 45 * (hits / titleWords.length);
    }

    if (candTitle.includes('live') && !tTitle.includes('live')) score -= 22;
    if (candTitle.includes('acoustic') && !tTitle.includes('acoustic')) score -= 18;
    if (candTitle.includes('short film') && !tTitle.includes('short film')) score -= 20;

    const candDur = Number(item.duration);
    if (targetDuration > 0 && Number.isFinite(candDur) && candDur > 0) {
      const diff = Math.abs(candDur - targetDuration);
      if (diff <= 3) score += 55;
      else if (diff <= 8) score += 35;
      else if (diff <= 20) score += 15;
      else if (diff > 60) score -= 35;
    }

    return score;
  }

  async function fetchSongInfoDirect(id) {
    const watchUrl = `https://www.youtube.com/watch?v=${id}`;
    const endpoints = [
      `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
      `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`,
    ];

    for (const url of endpoints) {
      try {
        const resp = await fetch(url);
        if (!resp.ok) continue;
        const data = await resp.json();
        if (!data || !data.title) continue;
        const cleaned = cleanTitleAndArtist(data.title, data.author_name || '');
        return {
          videoId: id,
          title: cleaned.title,
          artist: cleaned.artist,
          thumbnails: [
            `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`,
            `https://i.ytimg.com/vi/${id}/sddefault.jpg`,
            data.thumbnail_url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
            `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
          ],
        };
      } catch {
        // Intenta el siguiente respaldo
      }
    }
    throw new Error('No se pudo obtener la información del video.');
  }

  async function fetchLyricsDirect(title, artist, duration = 0) {
    const baseTitle = title.replace(/\([^)]*\)|\[[^\]]*\]/g, '').trim();
    const queries = [];
    if (artist && title) queries.push(`${artist} ${title}`);
    if (title) queries.push(title);
    if (artist && baseTitle && baseTitle.toLowerCase() !== title.toLowerCase()) {
      queries.push(`${artist} ${baseTitle}`);
    }
    if (baseTitle && baseTitle.toLowerCase() !== title.toLowerCase()) {
      queries.push(baseTitle);
    }

    let bestItem = null;
    let bestScore = -9999;
    const seenIds = new Set();

    for (const q of queries) {
      try {
        const resp = await fetch(
          `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`
        );
        if (!resp.ok) continue;
        const items = await resp.json();
        if (!Array.isArray(items)) continue;
        for (const item of items) {
          if (seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          const s = scoreLyricCandidate(item, title, artist, duration);
          if (s > bestScore) {
            bestScore = s;
            bestItem = item;
          }
        }
        if (bestItem && bestItem.syncedLyrics && bestScore >= 210) break;
      } catch {
        // Continúa con la siguiente consulta
      }
    }

    if (!bestItem) {
      return { found: false, synced: false, lyrics: [] };
    }

    const parsed = parseLrc(bestItem.syncedLyrics || '');
    if (parsed.length > 0) {
      return { found: true, synced: true, lyrics: parsed };
    }

    const fallbackPlain = distributePlainLyrics(
      bestItem.plainLyrics || '',
      duration || Number(bestItem.duration) || 0
    );
    return {
      found: fallbackPlain.length > 0,
      synced: false,
      lyrics: fallbackPlain,
    };
  }

  let detectedTitle = CONFIG.songTitle || '';
  let detectedArtist = CONFIG.songArtist || '';
  let lastLyricsDuration = -1;
  let isFetchingLyrics = false;

  async function fetchSongMetadata() {
    if (!videoId) {
      songTitleEl.textContent = 'Enlace inválido';
      songArtistEl.textContent = 'Revisa YOUTUBE_URL en config.js';
      return;
    }

    let info = null;

    // 1. Si corre en local, intenta primero server.py (/api/song)
    if (IS_LOCAL_HOST) {
      try {
        const resp = await fetch(`/api/song?id=${encodeURIComponent(videoId)}`);
        if (resp.ok) info = await resp.json();
      } catch {
        // Caerá al modo directo para sitios estáticos
      }
    }

    // 2. Modo estático (GitHub Pages / Netlify / Vercel): YouTube oEmbed directo
    if (!info) {
      try {
        info = await fetchSongInfoDirect(videoId);
      } catch {
        if (!CONFIG.songTitle) songTitleEl.textContent = 'Nuestra canción';
        if (!CONFIG.songArtist) songArtistEl.textContent = 'Para mi querida Pandy';
      }
    }

    if (info) {
      if (!CONFIG.songTitle && info.title) {
        detectedTitle = info.title;
        songTitleEl.textContent = info.title;
      }
      if (!CONFIG.songArtist && info.artist) {
        detectedArtist = info.artist;
        songArtistEl.textContent = info.artist;
      }
      if (!CONFIG.coverImageUrl && Array.isArray(info.thumbnails)) {
        loadBestThumbnail(info.thumbnails);
      }
    }

    if (CONFIG.autoFetchLyrics && detectedTitle) {
      const dur = player && isPlayerReady ? player.getDuration() : 0;
      await fetchAutoLyrics(detectedTitle, detectedArtist, dur);
    } else if (sortedLyrics.length > 0) {
      setLyricsDataset(sortedLyrics, 'Manual');
    }
  }

  async function fetchAutoLyrics(title, artist, duration = 0) {
    if (!CONFIG.autoFetchLyrics || !title || isFetchingLyrics) return;
    if (lastLyricsDuration > 0 && Math.abs(duration - lastLyricsDuration) < 10) return;

    isFetchingLyrics = true;
    if (sortedLyrics.length === 0) {
      setLyricsBadge('Buscando...');
      lyricOriginalEl.textContent = 'Buscando letra sincronizada…';
      lyricTranslationEl.textContent = '';
    }

    try {
      let data = null;

      // 1. Si corre en local, intenta primero server.py (/api/lyrics)
      if (IS_LOCAL_HOST) {
        try {
          const qs = new URLSearchParams({
            title,
            artist: artist || '',
            duration: String(Math.round(duration || 0)),
          });
          const resp = await fetch(`/api/lyrics?${qs.toString()}`);
          if (resp.ok) data = await resp.json();
        } catch {
          // Caerá al modo directo
        }
      }

      // 2. Modo estático (GitHub Pages): consulta directa a LRCLIB con CORS
      if (!data) {
        data = await fetchLyricsDirect(title, artist || '', duration || 0);
      }

      lastLyricsDuration = duration > 0 ? duration : 0;

      if (data.found && Array.isArray(data.lyrics) && data.lyrics.length > 0) {
        setLyricsDataset(
          data.lyrics,
          data.synced ? 'Sincronizada' : 'Aproximada'
        );
      } else if (Array.isArray(CONFIG.LYRICS) && CONFIG.LYRICS.length > 0) {
        setLyricsDataset(CONFIG.LYRICS, 'Manual');
      } else {
        setLyricsDataset([], 'Sin letra');
      }
    } catch {
      if (Array.isArray(CONFIG.LYRICS) && CONFIG.LYRICS.length > 0) {
        setLyricsDataset(CONFIG.LYRICS, 'Manual');
      } else {
        setLyricsBadge('No disponible');
        lyricOriginalEl.textContent = 'No se pudo cargar la letra en este momento.';
      }
    } finally {
      isFetchingLyrics = false;
    }
  }

  // ============================================================
  // 4. REPRODUCTOR YOUTUBE IFRAME API
  // ============================================================
  let player = null;
  let isPlayerReady = false;
  let isPlaying = false;
  let isSeeking = false;
  let pendingAutoPlay = false;
  let revealed = false;
  let progressTimer = null;

  function setStatus(msg) {
    statusEl.textContent = msg || '';
  }

  function updatePlayButton(playing) {
    isPlaying = playing;
    iconPlay.classList.toggle('hidden', playing);
    iconPause.classList.toggle('hidden', !playing);
    playToggleBtn.setAttribute('aria-pressed', String(playing));
    playToggleBtn.setAttribute(
      'aria-label',
      playing ? 'Pausar canción' : 'Reproducir canción'
    );
  }

  function setProgressVisual(current, duration) {
    const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
    const safeCurrent =
      Number.isFinite(current) && current >= 0
        ? Math.min(current, safeDuration || current)
        : 0;
    const percent = safeDuration > 0 ? (safeCurrent / safeDuration) * 100 : 0;

    if (!isSeeking) {
      progressBar.max = safeDuration > 0 ? safeDuration : 100;
      progressBar.value = safeDuration > 0 ? safeCurrent : 0;
    }
    progressBar.style.setProperty('--progress', `${percent}%`);
    currentTimeEl.textContent = formatTime(safeCurrent);
    durationTimeEl.textContent = formatTime(safeDuration);

    if (safeDuration > 0) {
      sunset.setProgress(safeCurrent / safeDuration);
    }
  }

  function startProgressLoop() {
    stopProgressLoop();
    progressTimer = window.setInterval(() => {
      if (!player || !isPlayerReady || isSeeking) return;
      const current = player.getCurrentTime();
      const duration = player.getDuration();
      setProgressVisual(current, duration);
      syncLyrics(current, true);
    }, 200);
  }

  function stopProgressLoop() {
    if (progressTimer !== null) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
  }

  function safePlay() {
    if (!videoId) {
      setStatus('Agrega un enlace válido en config.js.');
      return;
    }
    if (!isPlayerReady || !player) {
      pendingAutoPlay = true;
      setStatus('Preparando la canción…');
      return;
    }
    try {
      setStatus('');
      player.playVideo();
    } catch {
      setStatus('Toca Play para iniciar la canción.');
    }
  }

  function safePause() {
    if (!isPlayerReady || !player) return;
    player.pauseVideo();
  }

  function initYouTubePlayer() {
    if (!videoId || typeof YT === 'undefined' || !YT.Player) return;
    if (player) return;

    player = new YT.Player('youtube-player', {
      height: '1',
      width: '1',
      videoId,
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
      },
      events: {
        onReady: () => {
          isPlayerReady = true;
          const duration = player.getDuration();
          setProgressVisual(0, duration);

          // Re-ajusta la letra con la duración exacta del video (ej. 10 min version)
          if (CONFIG.autoFetchLyrics && detectedTitle && duration > 0) {
            fetchAutoLyrics(detectedTitle, detectedArtist, duration);
          }

          if (pendingAutoPlay) {
            pendingAutoPlay = false;
            safePlay();
          } else {
            setStatus('');
          }
        },
        onStateChange: (event) => {
          const state = event.data;
          if (state === YT.PlayerState.PLAYING) {
            updatePlayButton(true);
            setStatus('');
            startProgressLoop();
          } else if (state === YT.PlayerState.PAUSED) {
            updatePlayButton(false);
            stopProgressLoop();
          } else if (state === YT.PlayerState.ENDED) {
            updatePlayButton(false);
            stopProgressLoop();
            setProgressVisual(player.getDuration(), player.getDuration());
          } else if (state === YT.PlayerState.BUFFERING) {
            setStatus('Cargando audio…');
          }
        },
        onError: () => {
          updatePlayButton(false);
          stopProgressLoop();
          setStatus('No se pudo cargar este video de YouTube.');
        },
      },
    });
  }

  window.onYouTubeIframeAPIReady = initYouTubePlayer;
  if (typeof YT !== 'undefined' && YT.Player) {
    initYouTubePlayer();
  }

  // Inicia la carga de metadatos y letra en paralelo desde el primer segundo
  fetchSongMetadata();

  // Botón Hero -> Revela contenido y reproduce
  function revealDedication() {
    if (revealed) return;
    revealed = true;
    openBtn.disabled = true;

    safePlay();

    mainContent.classList.remove('hidden');
    mainContent.classList.add('flex');
    mainContent.setAttribute('aria-hidden', 'false');

    hero.classList.add('is-leaving');
    hero.setAttribute('aria-hidden', 'true');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        mainContent.classList.add('is-visible');
      });
    });

    window.setTimeout(() => {
      hero.classList.add('hidden');
    }, 700);
  }

  openBtn.addEventListener('click', revealDedication);

  playToggleBtn.addEventListener('click', () => {
    if (isPlaying) safePause();
    else safePlay();
  });

  progressBar.addEventListener('input', () => {
    isSeeking = true;
    const maxVal = parseFloat(progressBar.max) || 0;
    const target = parseFloat(progressBar.value) || 0;
    const percent = maxVal > 0 ? (target / maxVal) * 100 : 0;
    progressBar.style.setProperty('--progress', `${percent}%`);
    currentTimeEl.textContent = formatTime(target);
    if (maxVal > 0) sunset.setProgress(target / maxVal);
    syncLyrics(target, false);
  });

  const commitSeek = () => {
    if (!isSeeking) return;
    const target = parseFloat(progressBar.value) || 0;
    if (isPlayerReady && player) {
      player.seekTo(target, true);
    }
    syncLyrics(target, true);
    isSeeking = false;
  };

  progressBar.addEventListener('change', commitSeek);
  progressBar.addEventListener('pointerup', commitSeek);
  progressBar.addEventListener('touchend', commitSeek);

  // ============================================================
  // 5. CORAZONES FLOTANTES AUTOLIMPIABLES
  // ============================================================
  const HEART_COLORS =
    THEME_HEART_COLORS[activeTheme] || THEME_HEART_COLORS['calido-pastel'];
  const MAX_ACTIVE_HEARTS = 24;
  const prefersReducedMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  ).matches;

  function spawnHeart(originX, originY) {
    if (prefersReducedMotion || !heartsLayer) return;
    if (heartsLayer.childElementCount >= MAX_ACTIVE_HEARTS) return;

    const svgNS = 'http://www.w3.org/2000/svg';
    const heart = document.createElementNS(svgNS, 'svg');
    heart.setAttribute('viewBox', '0 0 24 24');
    heart.setAttribute('fill', 'currentColor');
    heart.setAttribute('aria-hidden', 'true');
    heart.classList.add('floating-heart');

    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute(
      'd',
      'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'
    );
    heart.appendChild(path);

    const size = Math.round(13 + Math.random() * 11);
    const jitterX = (Math.random() - 0.5) * 34;
    const driftX = (Math.random() - 0.5) * 72;
    const rise = Math.round(90 + Math.random() * 90);
    const rot = Math.round((Math.random() - 0.5) * 40);
    const duration = Math.round(1350 + Math.random() * 650);
    const color = HEART_COLORS[Math.floor(Math.random() * HEART_COLORS.length)];

    heart.style.setProperty('--x', `${originX + jitterX}px`);
    heart.style.setProperty('--y', `${originY}px`);
    heart.style.setProperty('--size', `${size}px`);
    heart.style.setProperty('--drift-x', `${driftX}px`);
    heart.style.setProperty('--rise', `${rise}px`);
    heart.style.setProperty('--rot', `${rot}deg`);
    heart.style.setProperty('--duration', `${duration}ms`);
    heart.style.setProperty('--heart-color', color);

    heartsLayer.appendChild(heart);

    const cleanup = () => {
      if (heart.parentNode) heart.parentNode.removeChild(heart);
    };
    heart.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, duration + 200);
  }

  function burstHearts(originX, originY, count = 6) {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => spawnHeart(originX, originY), i * 70);
    }
  }

  const likeMessages =
    Array.isArray(CONFIG.likeMessages) && CONFIG.likeMessages.length > 0
      ? CONFIG.likeMessages
      : ['Gracias por escucharla conmigo.'];
  let likeCount = 0;

  likeBtn.addEventListener('click', (event) => {
    const rect = likeBtn.getBoundingClientRect();
    const x = event.clientX || rect.left + rect.width / 2;
    const y = event.clientY || rect.top + rect.height / 2;
    burstHearts(x, y, 7);

    likeFeedbackEl.textContent = likeMessages[likeCount % likeMessages.length];
    likeCount += 1;
  });

  playerCard.addEventListener('click', (event) => {
    if (event.target.closest('#progress-bar')) return;
    if (!event.clientX && !event.clientY) return;
    burstHearts(event.clientX, event.clientY, 3);
  });
})();
