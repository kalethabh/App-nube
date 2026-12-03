#!/usr/bin/env python3
"""Junta en un solo GLB liviano un personaje con esqueleto y sus animaciones, cada una
sacada de su propio GLB (como los que entrega Magnific/Meshy, que repiten la malla en
cada archivo). Copia solo las pistas de animación, unidas por el nombre del hueso, y
pasa las texturas PNG a JPEG. No instala nada ni cobra nada.

Uso: python3 glb-animaciones.py base.glb salida.glb nombre=anim.glb [nombre=anim.glb ...]
     [--lado 2048] [--calidad 85]
"""
import io
import json
import struct
import sys

from PIL import Image


def leer(ruta):
    b = open(ruta, 'rb').read()
    lj = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + lj])
    o = 20 + lj
    lb = struct.unpack('<I', b[o:o + 4])[0]
    return j, bytearray(b[o + 8:o + 8 + lb])


def trozo(j, bin_, vista):
    bv = j['bufferViews'][vista]
    ini = bv.get('byteOffset', 0)
    return bytes(bin_[ini:ini + bv['byteLength']]), bv.get('byteStride')


class Armador:
    def __init__(self):
        self.bin = bytearray()
        self.vistas = []

    def vista(self, datos, stride=None, target=None):
        while len(self.bin) % 4:
            self.bin.append(0)
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(datos)}
        if stride:
            v['byteStride'] = stride
        if target:
            v['target'] = target
        self.bin += datos
        self.vistas.append(v)
        return len(self.vistas) - 1


def main():
    args = [a for a in sys.argv[1:]]
    lado, calidad = 2048, 85
    if '--lado' in args:
        i = args.index('--lado'); lado = int(args[i + 1]); del args[i:i + 2]
    if '--calidad' in args:
        i = args.index('--calidad'); calidad = int(args[i + 1]); del args[i:i + 2]
    base, salida, anims = args[0], args[1], [a.split('=', 1) for a in args[2:]]

    j, b = leer(base)
    arm = Armador()
    # 1) copia todas las vistas de la base (las imágenes se rehacen en JPEG)
    vistas_img = {im['bufferView'] for im in j.get('images', [])}
    mapa_vista = {}
    for i, bv in enumerate(j['bufferViews']):
        if i in vistas_img:
            continue
        datos, stride = trozo(j, b, i)
        mapa_vista[i] = arm.vista(datos, stride, bv.get('target'))
    for im in j.get('images', []):
        datos, _ = trozo(j, b, im['bufferView'])
        img = Image.open(io.BytesIO(datos))
        tiene_alfa = img.mode in ('RGBA', 'LA') and img.getchannel('A').getextrema()[0] < 250
        if max(img.size) > lado:
            img.thumbnail((lado, lado), Image.LANCZOS)
        out = io.BytesIO()
        if tiene_alfa:
            img.save(out, 'PNG', optimize=True); im['mimeType'] = 'image/png'
        else:
            img.convert('RGB').save(out, 'JPEG', quality=calidad, optimize=True); im['mimeType'] = 'image/jpeg'
        mapa_vista[im['bufferView']] = arm.vista(out.getvalue())
    for a in j['accessors']:
        if 'bufferView' in a:
            a['bufferView'] = mapa_vista[a['bufferView']]
    for im in j.get('images', []):
        im['bufferView'] = mapa_vista[im['bufferView']]

    # 2) las animaciones: se quitan las de la base y se agregan las de cada archivo
    por_nombre = {n.get('name'): i for i, n in enumerate(j['nodes'])}
    usados = set()
    animaciones = []
    for nombre, ruta in anims:
        ja, ba = leer(ruta)
        if not ja.get('animations'):
            raise SystemExit(f'{ruta}: no trae animación')
        an = ja['animations'][0]
        samplers, canales, cache = [], [], {}

        def copia_acc(ia):
            if ia in cache:
                return cache[ia]
            acc = dict(ja['accessors'][ia])
            datos, stride = trozo(ja, ba, acc['bufferView'])
            off = acc.pop('byteOffset', 0)
            if off:
                datos = datos[off:]
            acc['bufferView'] = arm.vista(datos, stride)
            j['accessors'].append(acc)
            cache[ia] = len(j['accessors']) - 1
            return cache[ia]

        for s in an['samplers']:
            samplers.append({'input': copia_acc(s['input']), 'output': copia_acc(s['output']),
                             'interpolation': s.get('interpolation', 'LINEAR')})
        for c in an['channels']:
            nodo = ja['nodes'][c['target']['node']].get('name')
            if nodo not in por_nombre:
                continue
            usados.add(nodo)
            canales.append({'sampler': c['sampler'], 'target': {'node': por_nombre[nodo], 'path': c['target']['path']}})
        animaciones.append({'name': nombre, 'samplers': samplers, 'channels': canales})
        print(f'  {nombre}: {len(canales)} pistas')
    j['animations'] = animaciones

    # 3) quita accesores que ya no usa nadie (los de la animación vieja de la base)
    vivos = set()
    for m in j['meshes']:
        for p in m['primitives']:
            vivos.update(p['attributes'].values())
            if 'indices' in p:
                vivos.add(p['indices'])
            for t in p.get('targets', []):
                vivos.update(t.values())
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s:
            vivos.add(s['inverseBindMatrices'])
    for an in animaciones:
        for s in an['samplers']:
            vivos.update((s['input'], s['output']))
    nuevo = {}
    accs = []
    for i, a in enumerate(j['accessors']):
        if i in vivos:
            nuevo[i] = len(accs); accs.append(a)
    j['accessors'] = accs
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: nuevo[v] for k, v in p['attributes'].items()}
            if 'indices' in p:
                p['indices'] = nuevo[p['indices']]
            if 'targets' in p:
                p['targets'] = [{k: nuevo[v] for k, v in t.items()} for t in p['targets']]
    for s in j.get('skins', []):
        if 'inverseBindMatrices' in s:
            s['inverseBindMatrices'] = nuevo[s['inverseBindMatrices']]
    for an in animaciones:
        for s in an['samplers']:
            s['input'], s['output'] = nuevo[s['input']], nuevo[s['output']]
    # 4) solo las vistas que siguen en uso
    en_uso = sorted({a['bufferView'] for a in accs if 'bufferView' in a} | {im['bufferView'] for im in j.get('images', [])})
    final = Armador()
    remap = {}
    for v in en_uso:
        bv = arm.vistas[v]
        remap[v] = final.vista(bytes(arm.bin[bv['byteOffset']:bv['byteOffset'] + bv['byteLength']]), bv.get('byteStride'), bv.get('target'))
    for a in accs:
        if 'bufferView' in a:
            a['bufferView'] = remap[a['bufferView']]
    for im in j.get('images', []):
        im['bufferView'] = remap[im['bufferView']]
    while len(final.bin) % 4:
        final.bin.append(0)
    j['bufferViews'] = final.vistas
    j['buffers'] = [{'byteLength': len(final.bin)}]
    js = json.dumps(j, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(final.bin)
    with open(salida, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(final.bin), 0x004E4942) + bytes(final.bin))
    print(f'{salida}: {total / 1e6:.1f} MB, animaciones: {[a["name"] for a in animaciones]}')


if __name__ == '__main__':
    main()
