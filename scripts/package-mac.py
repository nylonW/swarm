"""Bundle the production server with existing official Darwin Node distributions."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import sys

runtime = Path(sys.argv[1] if len(sys.argv) > 1 else '.swarm/mac-runtime')
base = 'Swarm/app/'
with ZipFile('release/Swarm-Mac.zip', 'w', compression=ZIP_DEFLATED, compresslevel=3) as bundle:
    bundle.write('scripts/Swarm.command', 'Swarm/Swarm.command')
    bundle.write('LICENSE', 'Swarm/LICENSE')
    bundle.writestr(base + 'package.json', json.dumps({'name': 'swarm-city', 'type': 'module', 'private': True}))
    for f in [*Path('dist').rglob('*'), *Path('server').glob('*.js'), *Path('skills/swarm').rglob('*'),
              Path('src/art/pixels.js'), Path('server/widget.html')]:
        if f.is_file() and not f.is_symlink() and f.name not in {'mcp.js','agent-tools.js','connector.js','cli.js'}:
            bundle.write(f, base + str(f))
    bundle.write('release/Swarm.mcpb', 'Swarm/Swarm.mcpb')
    with ZipFile('release/Swarm.mcpb') as extension:
        bundle.writestr(base + 'server/mcp.mjs', extension.read('server/mcp.mjs'))
    for arch in ['arm64', 'x64']:
        node = runtime / ('node-v24.24.0-darwin-' + arch)
        bundle.write(node / 'bin/node', base + 'bin/node-' + arch)
    bundle.write(node / 'LICENSE', base + 'licenses/node.txt')
    for pattern in ['*/LICENSE*', '@*/*/LICENSE*']:
        for pkg in Path('node_modules').glob(pattern):
            if pkg.is_file():
                bundle.write(pkg, base + 'licenses/' + str(pkg.relative_to('node_modules')))
