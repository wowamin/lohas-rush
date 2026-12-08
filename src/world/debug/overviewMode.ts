// DEV-only inspection of the current game's single Canvas.
export const isWorldOverview = !!import.meta.env?.DEV && typeof window!=='undefined' && new URLSearchParams(window.location.search).get('scene')==='world-overview';
