// Lê tests/fixtures/<rel> de forma síncrona, no Node (node:fs) e no gjs (Gio).
const isNode = Boolean(globalThis.process?.versions?.node);

let read;
if (isNode) {
    const {readFileSync} = await import('node:fs');
    const {fileURLToPath} = await import('node:url');
    const dir = fileURLToPath(new URL('./fixtures/', import.meta.url));
    read = rel => readFileSync(`${dir}${rel}`, 'utf8');
} else {
    const {default: Gio} = await import('gi://Gio');
    const dir = Gio.File.new_for_uri(import.meta.url).get_parent().get_child('fixtures');
    read = rel => {
        const [, bytes] = dir.resolve_relative_path(rel).load_contents(null);
        return new TextDecoder().decode(bytes);
    };
}

export function fixtureText(rel) {
    return read(rel);
}
