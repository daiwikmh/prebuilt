import sys
import cv2
import numpy as np

W, H = 1500, 1100
T = 20
img = np.full((H, W), 255, np.uint8)
X0, Y0, X1, Y1 = 100, 100, 1300, 900


def wall(a, b):
    cv2.line(img, a, b, 0, T)


def hsegs(y, x0, x1, gaps):
    pts = [x0]
    for g0, g1 in gaps:
        pts += [g0, g1]
    pts.append(x1)
    for i in range(0, len(pts), 2):
        wall((pts[i], y), (pts[i + 1], y))


def vsegs(x, y0, y1, gaps):
    pts = [y0]
    for g0, g1 in gaps:
        pts += [g0, g1]
    pts.append(y1)
    for i in range(0, len(pts), 2):
        wall((x, pts[i]), (x, pts[i + 1]))


def window_h(y, x0, x1):
    for dy in (-6, 0, 6):
        cv2.line(img, (x0, y + dy), (x1, y + dy), 0, 2)


def window_v(x, y0, y1):
    for dx in (-6, 0, 6):
        cv2.line(img, (x + dx, y0), (x + dx, y1), 0, 2)



hsegs(Y0, X0, X1, [(250, 450), (900, 1100)])
hsegs(Y1, X0, X1, [(250, 450), (900, 1100)])
vsegs(X0, Y0, Y1, [(300, 420), (650, 770)])
vsegs(X1, Y0, Y1, [(200, 320), (470, 590), (730, 850)])
vsegs(700, Y0, Y1, [(200, 300), (480, 580), (740, 840)])
hsegs(560, X0, 700, [(300, 400)])
hsegs(370, 700, X1, [])
hsegs(640, 700, X1, [])

window_h(Y0, 250, 450)
window_h(Y1, 250, 450)
window_h(Y0, 900, 1100)
window_h(Y1, 900, 1100)
window_v(X1, 200, 320)
window_v(X1, 470, 590)
window_v(X1, 730, 850)
window_v(X0, 650, 770)

cv2.ellipse(img, (300, 560), (100, 100), 0, 270, 360, 0, 2)
cv2.line(img, (300, 560), (300, 460), 0, 2)
cv2.ellipse(img, (700, 200), (100, 100), 0, 0, 90, 0, 2)
cv2.line(img, (700, 200), (800, 200), 0, 2)
cv2.ellipse(img, (700, 480), (100, 100), 0, 0, 90, 0, 2)
cv2.line(img, (700, 480), (800, 480), 0, 2)
cv2.ellipse(img, (700, 740), (100, 100), 0, 0, 90, 0, 2)
cv2.line(img, (700, 740), (800, 740), 0, 2)

cv2.line(img, (X0, 1000), (X1, 1000), 0, 2)
cv2.line(img, (X0, 990), (X0, 1010), 0, 2)
cv2.line(img, (X1, 990), (X1, 1010), 0, 2)
cv2.putText(img, "12.00 m", (640, 1040), cv2.FONT_HERSHEY_SIMPLEX, 1.0, 0, 2, cv2.LINE_AA)

for label, pos in [("LIVING", (300, 300)), ("KITCHEN", (280, 740)), ("BED 1", (960, 240)), ("BED 2", (960, 510)), ("BED 3", (960, 780))]:
    cv2.putText(img, label, pos, cv2.FONT_HERSHEY_SIMPLEX, 0.9, 90, 2, cv2.LINE_AA)

cv2.imwrite(sys.argv[1], img)
