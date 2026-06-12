const { createCanvas, loadImage } = require('@napi-rs/canvas');

/**
 * Generate a high-quality premium music card image matching Image 2 style
 */
async function generateCard(track, currentPos, trackDuration, nextTrack = null, guildData = null) {
  const canvas = createCanvas(800, 320);
  const ctx = canvas.getContext('2d');

  // Load thumbnail
  let thumbnail;
  try {
    thumbnail = await loadImage(track.thumbnail || 'https://via.placeholder.com/800x320?text=No+Thumbnail');
  } catch (e) {
    thumbnail = await loadImage('https://via.placeholder.com/800x320?text=Error+Loading+Thumbnail');
  }

  // ─── Background (Custom Banner or Blurred Thumbnail) ───────────────────
  let bgImg = thumbnail;
  let doBlur = true;
  const bgUrl = (guildData && guildData.isPremium) ? (guildData.customBanner || guildData.customPfp) : null;
  if (bgUrl) {
    try {
      bgImg = await loadImage(bgUrl);
      doBlur = false; // keep custom banner/PFP crisp and beautiful
    } catch (e) {}
  }

  ctx.save();
  if (doBlur) {
    ctx.filter = 'blur(40px) brightness(0.25)';
    ctx.drawImage(bgImg, -100, -100, 1000, 520);
  } else {
    // Custom banner drawn cleanly with dark overlay for readability
    ctx.drawImage(bgImg, 0, 0, 800, 320);
  }
  ctx.restore();

  // Premium Deep Dark Maroon/Plum Overlay
  const bgGradient = ctx.createLinearGradient(0, 0, 800, 320);
  bgGradient.addColorStop(0, doBlur ? 'rgba(46, 8, 16, 0.85)' : 'rgba(20, 5, 8, 0.75)');
  bgGradient.addColorStop(1, doBlur ? 'rgba(20, 5, 8, 0.95)' : 'rgba(10, 2, 4, 0.85)');
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, 800, 320);

  // Subtle border glow
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, 798, 318);

  // ─── Album Cover (Left Side) ───────────────────────────────────────────
  ctx.save();
  const coverSize = 240;
  const coverX = 40;
  const coverY = 40;
  const coverRadius = 16;
  
  // High quality drop shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 25;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 8;

  ctx.beginPath();
  ctx.roundRect(coverX, coverY, coverSize, coverSize, coverRadius);
  ctx.clip();
  ctx.drawImage(thumbnail, coverX, coverY, coverSize, coverSize);
  ctx.restore();

  // ─── Text Content (Right Side) ─────────────────────────────────────────
  const contentX = 320;
  const maxWidth = 440;

  // Track Title
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 40px sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
  ctx.shadowBlur = 8;
  let title = track.title;
  if (title.length > 25) title = title.substring(0, 24) + '...';
  ctx.fillText(title, contentX, 95, maxWidth);
  ctx.shadowBlur = 0; // reset shadow

  // Artist & Source
  const artist = track.author || 'Unknown Artist';
  const rawSource = (track.sourceName || 'youtube').toLowerCase();
  const sourceFormatted =
    rawSource === 'youtube' ? 'YouTube' :
    rawSource === 'spotify' ? 'Spotify' :
    rawSource === 'soundcloud' ? 'SoundCloud' :
    rawSource === 'apple' ? 'Apple Music' : 'YouTube';

  ctx.fillStyle = '#B3B3B3'; // Clean light gray
  ctx.font = '24px sans-serif';
  ctx.fillText(`${artist} • ${sourceFormatted}`, contentX, 140, maxWidth);

  // ─── Progress Bar ──────────────────────────────────────────────────────
  const barX = contentX;
  const barY = 210;
  const barWidth = maxWidth;
  const barHeight = 6;
  const barRadius = 3;

  const isStream = track.isStream || trackDuration === 0;
  const progressPercent = isStream ? 1 : Math.min(Math.max(currentPos / trackDuration, 0), 1);
  const fillWidth = Math.max(barWidth * progressPercent, 6);

  // Background Bar
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth, barHeight, barRadius);
  ctx.fill();

  // Filled Progress Bar (Pure White)
  ctx.save();
  ctx.shadowColor = 'rgba(255, 255, 255, 0.6)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(barX, barY, fillWidth, barHeight, barRadius);
  ctx.fill();
  ctx.restore();

  // Slider Knob (White Circle at Current Progress)
  if (!isStream) {
    const knobX = barX + fillWidth;
    const knobY = barY + barHeight / 2;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(knobX, knobY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ─── Timestamp & Duration Text ─────────────────────────────────────────
  ctx.fillStyle = '#E0E0E0';
  ctx.font = 'bold 20px sans-serif';

  const currentTimeText = isStream ? 'LIVE' : formatTime(currentPos);
  const totalDurationText = isStream ? '' : formatTime(trackDuration);

  // Left Timestamp
  ctx.textAlign = 'left';
  ctx.fillText(currentTimeText, barX, 255);

  // Right Total Duration
  if (!isStream) {
    ctx.textAlign = 'right';
    ctx.fillText(totalDurationText, barX + barWidth, 255);
  }
  ctx.textAlign = 'left'; // reset

  return canvas.toBuffer('image/png');
}

function formatTime(ms) {
  const secs = Math.floor(ms / 1000);
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

module.exports = { generateCard };
