const config = require('../config');

// Initialize spotify-url-info
let spotify;
try {
  // Use global fetch if available (Node 18+)
  spotify = require('spotify-url-info')(fetch);
} catch (err) {
  console.error('[SPOTIFY] Failed to initialize spotify-url-info:', err.message);
}

/**
 * Fetch tracks from a Spotify URL.
 * Falls back to scraper if API fails or is not configured.
 */
async function resolveSpotifyURL(url) {
  if (!spotify) return null;

  try {
    // getTracks is more stable for various Spotify URL types
    const tracks = await spotify.getTracks(url);
    if (!tracks || tracks.length === 0) return null;

    let name = 'Spotify Playlist';
    try {
      const data = await spotify.getData(url);
      name = data.name || data.title || 'Spotify';
    } catch (e) {
      // Fallback name
    }

    return {
      name,
      tracks: tracks.map(t => ({
        title: t.name,
        artist: t.artist || (t.artists ? t.artists.map(a => a.name).join(', ') : 'Unknown')
      }))
    };
  } catch (err) {
    console.error('[SPOTIFY] Resolver Error:', err.message);
    return null;
  }
}

module.exports = { resolveSpotifyURL };


