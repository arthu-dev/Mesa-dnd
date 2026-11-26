// Envia um mapa de teste (imagem gerada no navegador) e ativa.
export async function addMap(page, w = 400, h = 200, name = 'teste.png') {
  return page.evaluate(async ([w, h, name]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); g.fillStyle = '#3a7'; g.fillRect(0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    const { net } = window.__mesa;
    const up = await net.upload('mapa', new File([blob], name, { type: 'image/png' }));
    return net.send({ type: 'map.add', name: up.name, file: up.file });
  }, [w, h, name]);
}
export const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 10000 });
