# tolerant pixel compare of the pairs verify.cjs saved
import glob, json, sys
from PIL import Image, ImageChops
out = {}
for a in sorted(glob.glob('/tmp/v8cmp/*__a.png')):
    A = Image.open(a).convert('RGB'); B = Image.open(a.replace('__a', '__b')).convert('RGB')
    if A.size != B.size: out[a.split('/')[-1][:-7]] = 'SIZE ' + str(A.size) + str(B.size); continue
    d = ImageChops.difference(A, B).convert('L'); hist = d.histogram()
    big = sum(hist[9:]); mx = max(i for i, v in enumerate(hist) if v)
    out[a.split('/')[-1][:-7]] = 'same' if big == 0 else f'DIFF {big}px over 8 levels, max {mx}, bbox {d.point(lambda v: 255 if v > 8 else 0).getbbox()}'
json.dump(out, open(sys.argv[1], 'w'), indent=1)
bad = {k: v for k, v in out.items() if v != 'same'}
print(len(out), 'pairs;', len(out) - len(bad), 'same;', 'differences:', json.dumps(bad, indent=1))
