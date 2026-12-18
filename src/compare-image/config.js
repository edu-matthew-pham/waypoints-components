// Configuration is supplied by the host, not by learner input.
export function normalisePosition(value, fallback = 50) {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(100, Math.round(value))) : fallback;
}
export function comparisonConfig(raw) {
  const image = value => {
    if (!value || typeof value.src !== 'string' || value.src.length > 2_000_000 ||
        !/^data:image\/(?:png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/.test(value.src) ||
        typeof value.alt !== 'string' || !value.alt.trim() || value.alt.length > 240) {
      throw new Error('Each image must have local image data and meaningful alternative text.');
    }
    return { src: value.src, alt: value.alt.trim() };
  };
  const text = (value, fallback) => typeof value === 'string' ? value.trim().slice(0, 400) || fallback : fallback;
  return {
    before: image(raw?.before), after: image(raw?.after),
    title: text(raw?.title, 'Compare before and after'),
    description: text(raw?.description, 'Move the slider to compare the two images.'),
    position: normalisePosition(raw?.position), opacity: raw?.mode === 'fade',
  };
}
