"""Class · sand3d çalıştırıcısı: modelin yazdığı kısa sand3d programını güvenli bir alt kümede çalıştırır, GLB çıkarır.

sand3d (Sandflow-ai, Apache-2.0) Blender'ın bpy kütüphanesi üzerinde 3D nesneleri kısa Python programlarıyla
kurar: https://github.com/Sandflow-ai/sand3d — kurulum: `pip install sand3d` (Python 3.11 ya da 3.13).

Kullanım:  python -I sand3d_runner.py <çıktı-klasörü>     (stdin: {"code": "...", "name": "masa"})
           python -I sand3d_runner.py --check               (yalnız sürüm denetimi)
Sonuç tek satır: @@S3D@@{json}

Program güvenilmez sayılır (bir dil modeli yazdı). Çalıştırmadan önce sözdizimi ağacı denetlenir:
  - yalnız `import sand3d as s3d`, `import math`, `import random` (ve bunlardan `from … import`)
  - `_` ile başlayan ad / öznitelik yok (yalnız tek başına `_` serbest), sınıf, global, async yok
  - öznitelikler izin listesinden: sand3d / math / random adları, çerçeve ve liste yöntemleri,
    programdaki assembly(...) / Handle(...) çağrılarında adı verilen bağlantı noktaları
  - s3d.export, bpy, dosya, ağ, eval/exec/open/getattr… yok; öznitelik ataması yok
  - çalışırken her öznitelik okuması bir bekçiden geçer: sand3d / math / random dışı modüle erişilemez
Dışa aktarımı çalıştırıcı yapar (çıktı klasörüne, tek dosya). Süre sınırı Node tarafında (alt süreç öldürülür).
"""
import ast
import io
import json
import math
import os
import random
import sys
import time
import traceback
import types

MARK = '@@S3D@@'
MAX_CODE = 40_000


def emit(obj):
    sys.__stdout__.write('\n' + MARK + json.dumps(obj, ensure_ascii=False) + '\n')
    sys.__stdout__.flush()


# ---------------------------------------------------------------- denetim
BANNED_NAMES = {
    'eval', 'exec', 'compile', 'open', 'input', 'breakpoint', 'globals', 'locals', 'vars', 'getattr', 'setattr',
    'delattr', 'hasattr', 'dir', 'type', 'object', 'memoryview', 'help', 'exit', 'quit', 'super', 'classmethod',
    'staticmethod', 'property', 'bpy', 'os', 'sys', 'subprocess', 'importlib', 'builtins', 'license', 'credits',
}
BANNED_ATTRS = {
    'export', 'bpy', 'ops', 'data', 'context', 'app', 'utils', 'path_resolve', 'id_data', 'bl_rna', 'rna_type',
    'format', 'format_map', 'mro', 'gi_frame', 'gi_code', 'f_globals', 'f_locals', 'tb_frame', 'func_globals',
    'save', 'save_render', 'filepath', 'filepath_raw', 'library', 'node_tree', 'image', 'images', 'texts',
    'handlers', 'driver_add', 'driver_namespace', 'scripts', 'as_module', 'blend_data', 'empty_scene',
}
BANNED_KWARGS = {'font', 'trace'}  # text(font=yol) dosya okur, export(trace=) iz dosyası yazar
EXTRA_ATTRS = {
    # çerçeveler, nesneler, dallar (sand3d belgelerindeki yöntem ve alanlar)
    'face', 'edge', 'offset', 'turn', 'move', 'point', 'jitter', 'origin', 'normal', 'up', 'x', 'y', 'z',
    'tips', 'path', 'd', 'level', 'name', 'parent', 'root', 'edit', 'strict',
    # yüz / kenar adları
    'top', 'bottom', 'side', 'rim', 'seam', 'start', 'end', 'cut',
    # liste, sözlük, yazı yöntemleri
    'append', 'extend', 'insert', 'pop', 'index', 'count', 'items', 'keys', 'values', 'get', 'reverse', 'sort',
    'upper', 'lower', 'strip', 'split', 'join', 'replace', 'startswith', 'endswith', 'title', 'real', 'imag',
}
ALLOWED_IMPORTS = {'sand3d', 'math', 'random'}
SAFE_BUILTINS = {k: __builtins__[k] if isinstance(__builtins__, dict) else getattr(__builtins__, k) for k in (
    'abs', 'all', 'any', 'bool', 'dict', 'divmod', 'enumerate', 'filter', 'float', 'frozenset', 'int', 'isinstance',
    'len', 'list', 'map', 'max', 'min', 'pow', 'range', 'reversed', 'round', 'set', 'sorted', 'str', 'sum', 'tuple',
    'zip', 'Exception', 'ValueError', 'TypeError', 'IndexError', 'KeyError', 'ZeroDivisionError', 'RuntimeError',
    'ArithmeticError', 'StopIteration', 'True', 'False', 'None')}


class Rejected(Exception):
    pass


def allowed_attrs(s3d_names, tree):
    names = set(EXTRA_ATTRS) | s3d_names | {n for n in dir(math) if not n.startswith('_')} | {n for n in dir(random) if not n.startswith('_')}
    for node in ast.walk(tree):  # assembly("lamba", ..., head=Frame) → lamp.head
        if isinstance(node, ast.Call):
            fn = node.func.attr if isinstance(node.func, ast.Attribute) else node.func.id if isinstance(node.func, ast.Name) else ''
            if fn in ('assembly', 'Handle'):
                names |= {k.arg for k in node.keywords if k.arg}
    return names - BANNED_ATTRS


def check(code, s3d_names):
    if len(code) > MAX_CODE:
        raise Rejected(f'Program çok uzun ({len(code)} karakter; en çok {MAX_CODE}).')
    try:
        tree = ast.parse(code, '<program>')
    except SyntaxError as e:
        raise Rejected(f'SyntaxError line {e.lineno}: {e.msg}')
    attrs = allowed_attrs(s3d_names, tree)

    def bad(node, why):
        raise Rejected(f'line {getattr(node, "lineno", "?")}: {why}')

    for node in ast.walk(tree):
        if isinstance(node, (ast.ClassDef, ast.AsyncFunctionDef, ast.AsyncFor, ast.AsyncWith, ast.Await, ast.Global, ast.Nonlocal)):
            bad(node, f'{type(node).__name__} is not allowed in a sand3d program')
        if isinstance(node, ast.Import):
            for a in node.names:
                if a.name.split('.')[0] not in ALLOWED_IMPORTS or '.' in a.name:
                    bad(node, f'import {a.name} is not allowed (only sand3d, math, random)')
        if isinstance(node, ast.ImportFrom):
            if node.level or (node.module or '') not in ALLOWED_IMPORTS:
                bad(node, f'from {node.module} import is not allowed (only sand3d, math, random)')
            for a in node.names:
                if a.name == '*' or a.name.startswith('_') or (node.module == 'sand3d' and (a.name in BANNED_ATTRS or a.name not in s3d_names)):
                    bad(node, f'from {node.module} import {a.name} is not allowed')
        if isinstance(node, ast.alias) and node.asname and node.asname.startswith('_'):
            bad(node, 'names starting with _ are not allowed')
        if isinstance(node, ast.Name):
            if (node.id.startswith('_') and node.id != '_') or node.id in BANNED_NAMES:
                bad(node, f'name {node.id!r} is not allowed')
        if isinstance(node, (ast.FunctionDef, ast.Lambda)):
            args = node.args
            for a in args.posonlyargs + args.args + args.kwonlyargs + [x for x in (args.vararg, args.kwarg) if x]:
                if a.arg.startswith('_') and a.arg != '_':
                    bad(node, f'argument {a.arg!r} is not allowed')
            if isinstance(node, ast.FunctionDef) and node.name.startswith('_'):
                bad(node, f'function name {node.name!r} is not allowed')
        if isinstance(node, ast.Attribute):
            if not isinstance(node.ctx, ast.Load):
                bad(node, f'assigning to .{node.attr} is not allowed; use sand3d verbs (at, transform, scale)')
            if node.attr.startswith('_') or node.attr in BANNED_ATTRS:
                bad(node, f'.{node.attr} is not allowed' + (' — the runner exports the model itself; assign the root to `model`' if node.attr == 'export' else ''))
            if node.attr not in attrs:
                bad(node, f'.{node.attr} is not a sand3d verb or a known frame/list method')
        if isinstance(node, ast.keyword) and node.arg in BANNED_KWARGS:
            bad(node, f'{node.arg}= is not allowed here')
    return tree


class Guard(ast.NodeTransformer):
    """a.b → _s3d_ga(a, 'b'): çalışırken izin verilmeyen modüle geçişi durdurur."""
    def visit_Attribute(self, node):
        self.generic_visit(node)
        if isinstance(node.ctx, ast.Load):
            return ast.copy_location(ast.Call(func=ast.Name('_s3d_ga', ast.Load()), args=[node.value, ast.Constant(node.attr)], keywords=[]), node)
        return node


def module_ok(m):
    n = getattr(m, '__name__', '')
    return n in ('math', 'random') or n == 'sand3d' or n.startswith('sand3d.')


def guard_get(obj, name):
    if isinstance(obj, types.ModuleType) and not module_ok(obj):
        raise PermissionError(f'module {getattr(obj, "__name__", "?")} is not available in a sand3d program')
    value = getattr(obj, name)
    if isinstance(value, types.ModuleType) and not module_ok(value):
        raise PermissionError(f'.{name} leads outside sand3d; not available')
    return value


def guard_import(name, globals=None, locals=None, fromlist=(), level=0):
    if level or name not in ALLOWED_IMPORTS:
        raise ImportError(f'import {name} is not allowed (only sand3d, math, random)')
    return {'sand3d': SAND3D, 'math': math, 'random': random}[name]


# ---------------------------------------------------------------- çalıştırma
SAND3D = None


def is_model(v, bpy):
    return isinstance(v, bpy.types.Object) or type(v).__name__ in ('Handle',) or hasattr(v, 'root') and isinstance(getattr(v, 'root', None), bpy.types.Object)


def program_error(e):
    tb = traceback.extract_tb(e.__traceback__)
    lines = [f.lineno for f in tb if f.filename == '<program>']
    where = f'line {lines[-1]}: ' if lines else ''
    if isinstance(e, MemoryError):
        return f'{where}MemoryError: the program used too much memory (limit 4 GB); avoid huge lists and endless loops'
    return f'{where}{type(e).__name__}: {e}'


def stats(root, bpy, s3d):
    ob = getattr(root, 'root', root)
    objs = [ob] + list(ob.children_recursive) if isinstance(ob, bpy.types.Object) else []
    meshes = [o for o in objs if o.type == 'MESH']
    dg = bpy.context.evaluated_depsgraph_get()
    tris, lo, hi = 0, [math.inf] * 3, [-math.inf] * 3
    for o in meshes:
        ev = o.evaluated_get(dg); me = ev.to_mesh()
        try:
            me.calc_loop_triangles(); tris += len(me.loop_triangles)
            mw = o.matrix_world
            for v in me.vertices:
                w = mw @ v.co
                for i in range(3):
                    lo[i] = min(lo[i], w[i]); hi[i] = max(hi[i], w[i])
        finally:
            ev.to_mesh_clear()
    size = [round(hi[i] - lo[i], 2) for i in range(3)] if meshes else [0, 0, 0]
    try:
        unit = s3d.units()
    except Exception:
        unit = 'mm'
    return {'parts': len(meshes), 'triangles': tris, 'size': size, 'unit': unit}


def main():
    global SAND3D
    if '--check' in sys.argv:
        try:
            import sand3d, bpy
            emit({'ok': True, 'version': sand3d.__version__, 'bpy': bpy.app.version_string, 'python': sys.version.split()[0]})
        except Exception as e:
            emit({'ok': False, 'error': f'{type(e).__name__}: {e}', 'python': sys.version.split()[0]})
        return
    out_dir = sys.argv[1]
    req = json.loads(sys.stdin.read() or '{}')
    code = str(req.get('code') or '')
    name = ''.join(c for c in str(req.get('name') or 'model') if c.isalnum() or c in '-_')[:40] or 'model'
    try:
        import resource  # yalnız POSIX: çıkan dosya ≤ 256 MB
        resource.setrlimit(resource.RLIMIT_FSIZE, (256 << 20, 256 << 20))
    except Exception:
        pass
    t0 = time.time()
    try:
        import sand3d as s3d
        import bpy
    except Exception as e:
        emit({'ok': False, 'kind': 'missing', 'error': f'{type(e).__name__}: {e}'}); return
    if sys.platform.startswith('linux'):
        try:  # bellek yiyen program bilgisayarı kilitlemesin: veri ≤ 4 GB (bpy yüklüyken ~0,4 GB kullanılıyor)
            import resource
            resource.setrlimit(resource.RLIMIT_DATA, (4 << 30, 4 << 30))
        except Exception:
            pass
    SAND3D = s3d
    s3d_names = set(getattr(s3d, '__all__', ())) | {'edit'}  # yalnız resmi fiiller (dir() içinde sys, pathlib… da var)
    try:
        tree = check(code, s3d_names)
    except Rejected as e:
        emit({'ok': False, 'kind': 'rejected', 'error': str(e)}); return
    tree = ast.fix_missing_locations(Guard().visit(tree))
    builtins = dict(SAFE_BUILTINS, __import__=guard_import, print=lambda *a, **k: log.write(' '.join(map(str, a))[:500] + '\n'))
    log = io.StringIO()
    ns = {'__builtins__': builtins, '__name__': '__sand3d_program__', '_s3d_ga': guard_get, 's3d': s3d, 'math': math, 'random': random}
    real_out = sys.stdout
    sys.stdout = io.StringIO()  # bpy günlükleri sonucu bozmasın
    try:
        try:
            s3d.empty_scene()
        except Exception:
            pass
        exec(compile(tree, '<program>', 'exec'), ns)
        root = ns.get('model')
        if root is None:
            for k in ('result', 'root', 'obj', 'assembly_root'):
                if ns.get(k) is not None:
                    root = ns[k]; break
        if root is None and callable(ns.get('build')):
            root = ns['build']()
        if root is None:
            roots = [o for o in bpy.context.scene.objects if o.parent is None and o.type in ('MESH', 'EMPTY')]
            if not roots:
                raise RuntimeError('the program built nothing; assign the finished object to `model`')
            root = roots[0] if len(roots) == 1 else s3d.group(name, *roots)
        if isinstance(root, (list, tuple)):
            root = s3d.group(name, *root)
        if not is_model(root, bpy):
            raise TypeError(f'`model` must be a sand3d object (got {type(root).__name__})')
        path = os.path.join(out_dir, name + '.glb')
        s3d.export(root, path)
        st = stats(root, bpy, s3d)
    except Exception as e:
        sys.stdout = real_out
        emit({'ok': False, 'kind': 'runtime', 'error': program_error(e), 'log': log.getvalue()[-2000:]}); return
    finally:
        sys.stdout = real_out
    emit({'ok': True, 'file': path, 'seconds': round(time.time() - t0, 2), 'log': log.getvalue()[-2000:], **st,
          'version': s3d.__version__})


if __name__ == '__main__':
    main()
