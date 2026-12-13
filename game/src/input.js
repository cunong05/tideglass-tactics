// Input: mouse (hover previews, click to move/target, buttons) and full keyboard play
// (cursor with arrows/WASD, Enter to confirm, 1–3 abilities, Space to wait).
import { pixelToTile } from './render.js';

// The controller (main.js) supplies: onTileClick, onHover, onButton, onKey, buttonsAt.
export function attachInput(canvas, controller) {
  const toGameCoords = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    controller.onHover(p, pixelToTile(p.x, p.y));
  });
  canvas.addEventListener('mouseleave', () => controller.onHover(null, null));
  canvas.addEventListener('click', (event) => {
    const p = toGameCoords(event);
    const button = controller.buttonsAt(p);
    if (button) { controller.onButton(button); return; }
    const tile = pixelToTile(p.x, p.y);
    if (tile) controller.onTileClick(tile);
    else controller.onOutsideClick();
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    controller.onKey('Escape');
  });

  window.addEventListener('keydown', (event) => {
    const keys = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter', 'Escape',
      'w', 'a', 's', 'd', '1', '2', '3', 'h', 'm', 'r', 'Tab'];
    if (keys.includes(event.key)) {
      event.preventDefault();
      controller.onKey(event.key === ' ' ? 'Space' : event.key);
    }
  });
}
