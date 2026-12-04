# Recorta la cara de frente de cada hoja de personaje (app/public/oficina/torre/hoja-<id>.webp) para la Oficina:
# app/public/oficina/caras/<id>.webp, 256x256. Uso: python3 diseno/herramientas/caras-agentes.py app/public/oficina/caras
# (necesita opencv-python-headless<5 y Pillow; no gasta nada).
import cv2, os, sys, glob
from PIL import Image
SRC='/home/user/App-nube/app/public/oficina/torre'
OUT=sys.argv[1]
os.makedirs(OUT, exist_ok=True)
cas=cv2.CascadeClassifier(cv2.data.haarcascades+'haarcascade_frontalface_default.xml')
malos=[]
for f in sorted(glob.glob(SRC+'/hoja-*.webp')):
    id=os.path.basename(f)[5:-5]
    im=cv2.imread(f); g=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY); H,W=g.shape
    caras=cas.detectMultiScale(g,1.05,5,minSize=(int(W*0.025),int(W*0.025)))
    caras=[c for c in caras if c[1] < H*0.45 and c[2] < W*0.09]
    if not len(caras): malos.append(id); continue
    izq=min(caras,key=lambda c:c[0]+c[2]/2)  # la de frente es la de la izquierda
    grupo=[c for c in caras if abs((c[0]+c[2]/2)-(izq[0]+izq[2]/2)) < izq[2] and c[2] >= W*0.04]
    x,y,w,h=min(grupo or [izq],key=lambda c:c[2])  # si hay una caja dentro de otra, la de adentro es la cara
    cx,cy=x+w/2,y+h*0.55; s=w*1.9
    box=(int(cx-s/2),int(cy-s/2),int(cx+s/2),int(cy+s/2))
    Image.open(f).convert('RGB').crop(box).resize((256,256),Image.LANCZOS).save(f'{OUT}/{id}.webp',quality=86)
print('sin cara:',malos)
