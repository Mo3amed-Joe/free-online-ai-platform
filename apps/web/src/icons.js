// Shared inline icon set (same glyphs as the sidebar). Stroke icons, 24px grid, currentColor.
const PATHS = {
 "dashboard": "<path d=\"M3 11.5 12 4l9 7.5\"/><path d=\"M5.5 10.5V20h13v-9.5\"/>",
 "projects": "<rect x=\"3.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13.5\" y=\"3.5\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"3.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"1.5\"/><rect x=\"13.5\" y=\"13.5\" width=\"7\" height=\"7\" rx=\"1.5\"/>",
 "agents": "<rect x=\"5\" y=\"8\" width=\"14\" height=\"11\" rx=\"3\"/><path d=\"M12 4v4\"/><circle cx=\"9.5\" cy=\"13.5\" r=\"1\"/><circle cx=\"14.5\" cy=\"13.5\" r=\"1\"/>",
 "models": "<path d=\"M12 3 20 7.5v9L12 21l-8-4.5v-9z\"/><path d=\"M12 12 20 7.5M12 12 4 7.5M12 12v9\"/>",
 "providers": "<path d=\"M9 3v5M15 3v5\"/><path d=\"M6 8h12v3a6 6 0 0 1-12 0z\"/><path d=\"M12 17v4\"/>",
 "ecosystem": "<circle cx=\"5\" cy=\"6\" r=\"2\"/><circle cx=\"5\" cy=\"18\" r=\"2\"/><circle cx=\"12\" cy=\"12\" r=\"2.5\"/><circle cx=\"19\" cy=\"12\" r=\"2\"/><path d=\"M7 6c4 0 3 6 2.6 6M7 18c4 0 3-6 2.6-6M14.5 12H17\"/>",
 "routing": "<circle cx=\"6\" cy=\"6\" r=\"2\"/><circle cx=\"18\" cy=\"18\" r=\"2\"/><path d=\"M8 6h5a4 4 0 0 1 0 8h-2a4 4 0 0 0 0 4h5\"/>",
 "executions": "<rect x=\"3.5\" y=\"3.5\" width=\"17\" height=\"17\" rx=\"3\"/><path d=\"m10 8.5 5 3.5-5 3.5z\"/>",
 "devices": "<rect x=\"3\" y=\"5\" width=\"18\" height=\"11\" rx=\"2\"/><path d=\"M8 20h8M12 16v4\"/>",
 "workspaces": "<path d=\"M3.5 8.5 12 4l8.5 4.5L12 13z\"/><path d=\"m3.5 12.5 8.5 4.5 8.5-4.5\"/>",
 "workflows": "<circle cx=\"6\" cy=\"5.5\" r=\"2\"/><circle cx=\"6\" cy=\"18.5\" r=\"2\"/><circle cx=\"18\" cy=\"12\" r=\"2\"/><path d=\"M6 7.5v9M8 5.5h4a4 4 0 0 1 4 4v.5M8 18.5h4a4 4 0 0 0 4-4v-.5\"/>",
 "monitoring": "<path d=\"M3 12h4l2.5-6 4 12L16 12h5\"/>",
 "users": "<circle cx=\"12\" cy=\"8\" r=\"3.5\"/><path d=\"M5 20a7 7 0 0 1 14 0\"/>",
 "roles": "<path d=\"M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z\"/><path d=\"m9 12 2 2 4-4\"/>",
 "sessions": "<circle cx=\"12\" cy=\"12\" r=\"8.5\"/><path d=\"M12 7.5V12l3 2\"/>",
 "chat": "<path d=\"M4 5.5h16v10H9l-5 4v-4z\"/><path d=\"M8 9.5h8M8 12.5h5\"/>",
 "settings": "<circle cx=\"12\" cy=\"12\" r=\"3\"/><path d=\"M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8\"/>"
};
export function iconSvg(name, size = 18) {
  const body = PATHS[name];
  if (!body) return "";
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
