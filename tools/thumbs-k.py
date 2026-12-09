# 3D box art for trivia-night, typing-race, math-sprint, hangman, word-grid: previews/<id>-cover.png (512x512).
# Reuses the helpers of tools/render-thumbs.py (not edited, only read) and renders on the CPU.
# Usage: blender -b -P tools/thumbs-k.py -- [id ...] [--size 512] [--samples 64]
# Then: python tools/make-thumbs.py
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'render-thumbs.py'), encoding='utf-8').read()
src = src[:src.index('\nGAMES = {')]                      # helpers only, not the render loop
src = src.replace("('OPTIX', 'CUDA', 'HIP', 'ONEAPI')", '()')   # CPU only
G = dict(globals()); G['__file__'] = os.path.join(HERE, 'render-thumbs.py'); G['__name__'] = 'render_thumbs_helpers'
exec(compile(src, 'render-thumbs.py', 'exec'), G)
globals().update({k: v for k, v in G.items() if not k.startswith('__')})

PAPER, INK = '#f3efe4', '#1a1a1a'

def label(s, size, loc, col=INK, rot=(0, 0, 0)):
    return text(s, size, matte(col), loc, rot, depth=.03, bv=.004)

def trivia_night(c):
    c.el = 50; c.az = 0; c.bg = ('#e9b44c', '#8a5a14'); c.fill = .9
    floor(matte(PAPER))
    box(5.2, 3.6, .3, plastic('#ffffff'), (0, 1.0, .15), bv=.08)
    box(5.2, 3.6, .04, matte(INK), (0, 1.0, .02), bv=0)
    label('?', 3.2, (0, 1.2, .34))
    cols = ['#c4503e', '#3b6ea8', '#4d8a5c', '#e3b23c']
    for i, col in enumerate(cols):
        x = -1.3 + (i % 2) * 2.6; y = -2.2 - (i // 2) * 1.1
        box(2.4, .85, .22, plastic(col), (x, y, .11), bv=.06)
        box(1.5, .14, .06, matte('#ffffff'), (x, y, .24), bv=.01)
    cyl(.9, .5, plastic('#c4503e'), (3.4, -2.6, .45)); cyl(1.2, .3, plastic(INK), (3.4, -2.6, .15))
    c.focus = [V((-3.2, 3.2, 0)), V((4.6, 3.2, 0)), V((-3.2, -4.2, 0)), V((4.6, -4.0, .9))]

def typing_race(c):
    c.el = 46; c.az = 0; c.bg = ('#7fb3b0', '#1d4a48'); c.fill = .9
    floor(matte(PAPER))
    rows = ['QWERT', 'ASDFG', 'ZXCVB']
    for r, row in enumerate(rows):
        for i, ch in enumerate(row):
            x = -2.4 + i * 1.2 + r * .35; y = 1.4 - r * 1.25
            hot = (r, i) in ((1, 2), (0, 3))
            box(1.05, 1.05, .45, plastic('#e3b23c' if hot else '#ffffff'), (x, y, .22), bv=.12)
            label(ch, .7, (x, y, .47))
    # a race lane with a finish strip
    box(8.0, .22, .06, matte(INK), (0, -2.9, .03), bv=0)
    box(.5, 1.1, .5, plastic('#c4503e'), (-2.6, -2.9, .3), bv=.1)
    box(.5, 1.1, .5, plastic('#3b6ea8'), (-.2, -2.9, .3), bv=.1)
    for r in range(3):
        for k in range(2):
            box(.3, .3, .07, matte(INK if (r + k) % 2 == 0 else '#ffffff'), (3.5 + k * .3, -2.3 - r * .3, .04), bv=0)
    c.focus = [V((-3.4, 2.3, 0)), V((3.6, 2.3, 0)), V((-3.4, -3.6, 0)), V((4.2, -3.4, .6))]

def math_sprint(c):
    c.el = 50; c.az = 0; c.bg = ('#7a8fd1', '#1f2a5c'); c.fill = .9
    floor(matte(PAPER))
    items = [('+', '#c4503e', -1.6, 1.5), ('-', '#3b6ea8', 1.6, 1.5), ('x', '#4d8a5c', -1.6, -1.5), ('/', '#e3b23c', 1.6, -1.5)]
    for s, col, x, y in items:
        box(2.8, 2.8, .5, plastic(col), (x, y, .25), bv=.14)
        if s == 'x':
            for a in (45, -45): box(1.5, .3, .1, matte('#ffffff'), (x, y, .55), (0, 0, a), bv=.03)
        elif s == '/':
            box(1.5, .3, .1, matte(INK), (x, y, .55), bv=.03); sphere(.2, matte(INK), (x, y + .65, .6)); sphere(.2, matte(INK), (x, y - .65, .6))
        elif s == '+':
            box(1.5, .3, .1, matte('#ffffff'), (x, y, .55), bv=.03); box(.3, 1.5, .1, matte('#ffffff'), (x, y, .55), bv=.03)
        else:
            box(1.5, .3, .1, matte('#ffffff'), (x, y, .55), bv=.03)
    c.focus = [V((-3.2, 3.2, 0)), V((3.2, 3.2, 0)), V((-3.2, -3.2, 0)), V((3.2, -3.2, .6))]

def hangman(c):
    c.el = 22; c.az = 0; c.bg = ('#f5efe0', '#a89e86'); c.fill = .9
    floor(matte('#e9e4d6'))
    wood = matte('#8a5a36')
    box(3.2, 1.0, .35, wood, (0, 0, .17), bv=.05)
    box(.38, .38, 5.4, wood, (-1.1, 0, 2.9), bv=.05)
    box(3.0, .38, .38, wood, (.3, 0, 5.4), bv=.05)
    limb((-1.1, 0, 4.2), (-.1, 0, 5.3), .1, .1, wood)
    tube([(1.4, 0, 5.3), (1.4, 0, 4.3)], .05, matte(INK))
    torus(.5, .06, matte(INK), (1.4, 0, 4.0), (90, 0, 0))
    for i, ch in enumerate('TREE'):
        box(.8, .15, .9, plastic('#ffffff'), (-1.9 + i * 1.0, -1.6, .45), bv=.06)
        label(ch, .6, (-1.9 + i * 1.0, -1.7, .5), INK, (90, 0, 0))
    c.focus = [V((-2.6, -2.0, 0)), V((2.6, 1, 0)), V((-1.1, 0, 5.8)), V((2.2, 0, 5.4))]

def word_grid(c):
    c.el = 52; c.az = 0; c.bg = ('#8a74b5', '#2c1f4d'); c.fill = .92
    floor(matte(PAPER))
    layout = ['RRBBN', 'BNRNB', 'NNKRB', 'RBNBN', 'BRNRN']
    pal = {'R': '#c4503e', 'B': '#3b6ea8', 'N': '#e6dcc2', 'K': '#1a1a1a'}
    for r, row in enumerate(layout):
        for i, ch in enumerate(row):
            x = -2.2 + i * 1.1; y = 2.2 - r * 1.1
            box(1.0, 1.0, .3, plastic(pal[ch]), (x, y, .15), bv=.07)
            if ch != 'K':
                box(.6, .09, .04, matte('#ffffff' if ch in 'RB' else INK), (x, y, .32), bv=0)
    c.focus = [V((-2.8, 2.8, 0)), V((2.8, 2.8, 0)), V((-2.8, -2.8, 0)), V((2.8, -2.8, .4))]

GAMES_K = {'trivia-night': trivia_night, 'typing-race': typing_race, 'math-sprint': math_sprint, 'hangman': hangman, 'word-grid': word_grid}
failed = []
for gid in (ARGS or list(GAMES_K)):
    try:
        c = reset()
        GAMES_K[gid](c)
        render(c, os.path.join(OUT, gid + '-cover.png'))
        print('OK', gid, flush=True)
    except Exception:
        import traceback; traceback.print_exc(); failed.append(gid)
print('FAILED', failed)
