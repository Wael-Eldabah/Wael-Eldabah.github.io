// Extract a lighting pass from the photographed mineral and glass. Because it
// shares the plate's image coordinates, light stays registered during tilt/zoom.
export function mineralHighlights(image) {
  const plate = document.createElement('canvas');
  plate.width = 512;
  plate.height = Math.round(512 * image.naturalHeight / image.naturalWidth);
  const context = plate.getContext('2d', {willReadFrequently:true});
  context.drawImage(image, 0, 0, plate.width, plate.height);
  const pixels = context.getImageData(0, 0, plate.width, plate.height);
  const rgba=pixels.data;
  for (let i = 0; i < rgba.length; i += 4) {
    const r=rgba[i], g=rgba[i+1], b=rgba[i+2];
    const mineral = b - g;
    const glass = Math.min(b,g) - r;
    const strength = Math.max(0, Math.min(1, (Math.max(mineral,glass)-14)/85));
    pixels.data[i+3] *= strength;
  }
  context.putImageData(pixels, 0, 0);
  return plate;
}

export function lightSurface(ctx, plate, width, height, time, tilt, energy) {
  ctx.save();
  ctx.globalCompositeOperation='screen';
  if (energy > .005) {
    ctx.globalAlpha=Math.min(1,energy*1.6);
    ctx.drawImage(plate,-width/2,-height/2,width,height);
  }
  const center=.5+.38*Math.sin(time*.38+tilt);
  const bands=16;
  for (let i=0;i<bands;i++) {
    const fraction=Math.max(0,1-Math.abs((i+.5)/bands-center)*4);
    if (!fraction) continue;
    ctx.globalAlpha=.48*fraction*fraction;
    ctx.drawImage(plate,i*plate.width/bands,0,plate.width/bands,plate.height,
      width*(i/bands-.5),-height/2,width/bands,height);
  }
  ctx.restore();
}
