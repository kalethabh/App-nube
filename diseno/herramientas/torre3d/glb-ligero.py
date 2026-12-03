#!/usr/bin/env python3
"""Aligera un GLB de una sola malla texturizada (como los que salen de Magnific) sin
instalar nada: cuantiza posiciones, normales y UV (KHR_mesh_quantization) y pasa la
textura a JPEG del tamaño pedido. No cambia la forma ni cobra nada.

Uso: python3 glb-ligero.py entrada.glb salida.glb [lado_textura=2048] [calidad=85]
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}


def leer(ruta):
    b = open(ruta, 'rb').read()
    lj = struct.unpack('<I', b[12:16])[0]
    j = json.loads(b[20:20 + lj])
    o = 20 + lj
    lb = struct.unpack('<I', b[o:o + 4])[0]
    return j, b[o + 8:o + 8 + lb]


def accesor(j, bin_, i):
    a = j['accessors'][i]
    bv = j['bufferViews'][a['bufferView']]
    n = NCOMP[a['type']]
    dt = COMP[a['componentType']]
    ini = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    paso = bv.get('byteStride')
    if paso and paso != n * np.dtype(dt).itemsize:
        raise SystemExit('accesor intercalado: no soportado')
    return np.frombuffer(bin_, dtype=dt, count=a['count'] * n, offset=ini).reshape(a['count'], n) if n > 1 else \
        np.frombuffer(bin_, dtype=dt, count=a['count'], offset=ini)


def main():
    ent, sal = sys.argv[1], sys.argv[2]
    lado = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
    calidad = int(sys.argv[4]) if len(sys.argv) > 4 else 85
    j, b = leer(ent)
    if len(j['meshes']) != 1 or len(j['meshes'][0]['primitives']) != 1:
        raise SystemExit('se espera una sola malla con una sola primitiva')
    prim = j['meshes'][0]['primitives'][0]
    pos = accesor(j, b, prim['attributes']['POSITION']).astype(np.float64)
    nrm = accesor(j, b, prim['attributes']['NORMAL']).astype(np.float64) if 'NORMAL' in prim['attributes'] else None
    uv = accesor(j, b, prim['attributes']['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in prim['attributes'] else None
    idx = accesor(j, b, prim['indices'])

    centro = (pos.max(0) + pos.min(0)) / 2
    escala = float(np.abs(pos - centro).max()) or 1.0
    qpos = np.round((pos - centro) / escala * 32767).astype(np.int16)
    qpos4 = np.zeros((len(pos), 4), np.int16)
    qpos4[:, :3] = qpos
    partes = []

    def agrega(datos, alinear=4):
        while sum(len(p) for p in partes) % alinear:
            partes.append(b'\0')
        ini = sum(len(p) for p in partes)
        partes.append(datos)
        return ini, len(datos)

    vistas, accs = [], []

    def nueva_vista(datos, stride=None, target=None):
        ini, lon = agrega(datos)
        v = {'buffer': 0, 'byteOffset': ini, 'byteLength': lon}
        if stride:
            v['byteStride'] = stride
        if target:
            v['target'] = target
        vistas.append(v)
        return len(vistas) - 1

    v = nueva_vista(qpos4.tobytes(), 8, 34962)
    qmin = qpos.min(0).tolist()
    qmax = qpos.max(0).tolist()
    accs.append({'bufferView': v, 'componentType': 5122, 'count': len(pos), 'type': 'VEC3', 'normalized': True,
                 'min': qmin, 'max': qmax})
    atr = {'POSITION': 0}
    if nrm is not None:
        n = nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
        q = np.zeros((len(n), 4), np.int8)
        q[:, :3] = np.round(n * 127).astype(np.int8)
        accs.append({'bufferView': nueva_vista(q.tobytes(), 4, 34962), 'componentType': 5120, 'count': len(n),
                     'type': 'VEC3', 'normalized': True})
        atr['NORMAL'] = len(accs) - 1
    if uv is not None:
        if uv.min() >= -1e-4 and uv.max() <= 1 + 1e-4:
            q = np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)
            accs.append({'bufferView': nueva_vista(q.tobytes(), 4, 34962), 'componentType': 5123, 'count': len(uv),
                         'type': 'VEC2', 'normalized': True})
        else:
            accs.append({'bufferView': nueva_vista(uv.astype(np.float32).tobytes(), 8, 34962), 'componentType': 5126,
                         'count': len(uv), 'type': 'VEC2'})
        atr['TEXCOORD_0'] = len(accs) - 1
    ind = idx.astype(np.uint16 if len(pos) < 65536 else np.uint32)
    accs.append({'bufferView': nueva_vista(ind.tobytes(), None, 34963), 'componentType': 5123 if ind.dtype == np.uint16 else 5125,
                 'count': len(ind), 'type': 'SCALAR'})
    prim_n = {'attributes': atr, 'indices': len(accs) - 1, 'material': prim.get('material', 0)}

    imagenes = []
    for im in j.get('images', []):
        bv = j['bufferViews'][im['bufferView']]
        crudo = b[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        img = Image.open(io.BytesIO(crudo)).convert('RGB')
        if max(img.size) > lado:
            img.thumbnail((lado, lado), Image.LANCZOS)
        out = io.BytesIO()
        img.save(out, 'JPEG', quality=calidad, optimize=True)
        imagenes.append({'bufferView': nueva_vista(out.getvalue()), 'mimeType': 'image/jpeg'})

    # La malla queda centrada y en [-1, 1]; el nodo devuelve su tamaño y lugar,
    # respetando el giro que traía el original (T·R·S de glTF).
    orig = (j.get('nodes') or [{}])[0]
    if 'matrix' in orig or 'scale' in orig or 'translation' in orig:
        raise SystemExit('nodo con matriz, escala o traslación: no soportado')
    nodo = {'mesh': 0, 'name': orig.get('name', 'modelo'), 'scale': [escala] * 3}
    t = centro
    if 'rotation' in orig:
        x, y, z, w = orig['rotation']
        r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                      [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                      [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
        t = r @ centro
        nodo['rotation'] = orig['rotation']
    nodo['translation'] = t.tolist()
    while sum(len(p) for p in partes) % 4:
        partes.append(b'\0')
    binario = b''.join(partes)
    usados = set(j.get('extensionsUsed', [])) | {'KHR_mesh_quantization'}
    nj = {
        'asset': {'version': '2.0', 'generator': 'kads glb-ligero'},
        'extensionsUsed': sorted(usados), 'extensionsRequired': ['KHR_mesh_quantization'],
        'scene': 0, 'scenes': [{'nodes': [0]}],
        'nodes': [nodo],
        'meshes': [{'primitives': [prim_n]}],
        'materials': j.get('materials', []), 'textures': j.get('textures', []), 'samplers': j.get('samplers', []),
        'images': imagenes, 'accessors': accs, 'bufferViews': vistas, 'buffers': [{'byteLength': len(binario)}],
    }
    if not nj['samplers']:
        nj.pop('samplers')
    js = json.dumps(nj, separators=(',', ':')).encode()
    js += b' ' * ((4 - len(js) % 4) % 4)
    total = 12 + 8 + len(js) + 8 + len(binario)
    with open(sal, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A) + js)
        f.write(struct.pack('<II', len(binario), 0x004E4942) + binario)
    print(f'{ent}: {len(b) / 1e6:.1f} MB -> {sal}: {total / 1e6:.1f} MB')


if __name__ == '__main__':
    main()
