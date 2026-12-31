const COLOR_NAMES = ['black', 'blue', 'orange', 'red'];

export function tileElement(tile, selected, onTile) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = `tile ${tile.joker ? 'joker' : `c${tile.color}`}${selected ? ' selected' : ''}`;
  const face = document.createElement('span');
  face.className = 'face';
  face.textContent = tile.joker ? '' : String(tile.num);
  el.appendChild(face);
  el.tileId = tile.id;
  el.setAttribute('aria-label', tile.joker ? 'Joker' : `${COLOR_NAMES[tile.color]} ${tile.num}`);
  el.addEventListener('click', (event) => {
    if (el.wasDragged) {
      el.wasDragged = false;
      return;
    }
    event.stopPropagation();
    onTile(tile);
  });
  return el;
}
