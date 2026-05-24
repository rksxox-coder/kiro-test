import * as THREE from 'three';

// Mini-map renderer (Canvas2D). Centers on the player, rotates with heading,
// shows islands, bridges, station markers, and a north indicator. Cheap to
// run because it's just 2D drawing.
export function createMinimap(stations, isleList) {
  const canvas = document.getElementById('minimap');
  if (!canvas) return { update() {}, setVisible() {} };
  const ctx = canvas.getContext('2d');
  const SIZE = canvas.width;
  const SCALE = SIZE / 130; // world units mapped onto the canvas

  const _dir = new THREE.Vector3();

  function setVisible(v) { canvas.style.display = v ? 'block' : 'none'; }

  function update(camera, activeId) {
    camera.getWorldDirection(_dir);
    const heading = Math.atan2(_dir.x, _dir.z); // 0 = +Z

    ctx.save();
    ctx.clearRect(0, 0, SIZE, SIZE);

    // Clip to circular dial
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 12, 24, 0.78)';
    ctx.fill();
    ctx.save();
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
    ctx.clip();

    // Center on player and rotate by heading so "up" = forward
    ctx.translate(SIZE / 2, SIZE / 2);
    ctx.rotate(-heading);
    ctx.translate(-camera.position.x * SCALE, -camera.position.z * SCALE);

    // Bridges (drawn under islands)
    ctx.strokeStyle = 'rgba(154, 126, 84, 0.85)';
    ctx.lineWidth = 3.2 * SCALE;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -12 * SCALE); ctx.lineTo(0, -32 * SCALE);
    ctx.moveTo(0,  12 * SCALE); ctx.lineTo(0,  32 * SCALE);
    ctx.moveTo( 12 * SCALE, 0); ctx.lineTo( 32 * SCALE, 0);
    ctx.moveTo(-12 * SCALE, 0); ctx.lineTo(-32 * SCALE, 0);
    ctx.stroke();

    // Islands
    for (const isle of isleList) {
      ctx.beginPath();
      ctx.arc(isle.cx * SCALE, isle.cz * SCALE, isle.r * SCALE, 0, Math.PI * 2);
      ctx.fillStyle = '#' + new THREE.Color(isle.color).getHexString();
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Station markers
    for (const s of stations) {
      const px = s.position.x * SCALE;
      const pz = s.position.z * SCALE;
      const isActive = s.id === activeId;
      ctx.beginPath();
      ctx.arc(px, pz, isActive ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = isActive ? '#7ad7ff' : '#ff9a5a';
      ctx.fill();
      if (isActive) {
        ctx.beginPath();
        ctx.arc(px, pz, 8, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(122, 215, 255, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();

    // Player triangle, always centered, points up
    ctx.fillStyle = '#7ad7ff';
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, SIZE / 2 - 8);
    ctx.lineTo(SIZE / 2 + 5, SIZE / 2 + 5);
    ctx.lineTo(SIZE / 2 - 5, SIZE / 2 + 5);
    ctx.closePath();
    ctx.fill();

    // Border ring
    ctx.beginPath();
    ctx.arc(SIZE / 2, SIZE / 2, SIZE / 2 - 1, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // North marker (rotates with heading)
    ctx.save();
    ctx.translate(SIZE / 2, SIZE / 2);
    ctx.rotate(-heading);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = 'bold 11px ui-sans-serif, system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 0, -SIZE / 2 + 11);
    ctx.restore();

    ctx.restore();
  }

  return { update, setVisible };
}
